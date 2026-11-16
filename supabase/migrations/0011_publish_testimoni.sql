-- =====================================================================
-- 0011 · SCHEDULER, AUTO-UPLOAD INSTAGRAM & TESTIMONI
-- (brief klien menyebutnya "Tahap 9 – Scheduler & Testimoni"; di kode = tahap 11 karena 9 sudah dipakai Review)
--
-- 1. Penjadwalan: slot yang sudah disetujui klien (Gerbang 2) melewati GERBANG 3 "cek akhir sebelum tayang"
--    oleh owner/tim → terjadwal → job publish_slot berjalan tepat di publish_at → Meta Graph API
--    (akun IG Business/Creator yang terhubung ke Facebook Page). Tanpa sambungan Page = mode manual:
--    tim diberi tahu saat waktunya tayang, mengunggah sendiri, lalu menempel tautan postingan.
-- 2. Log unggahan per langkah (container → status → publish → permalink) + retry otomatis untuk
--    galat sementara, notifikasi tim untuk galat permanen / percobaan habis.
-- 3. Testimoni: form dibuka begitu klien mengirim bukti bayar (atau pembayaran gateway lunas), satu per
--    invoice. Tampil publik HANYA bila klien mengizinkan DAN semua jadwal tayang periode itu selesai.
--    Owner bisa menyembunyikan; klien bisa menarik izin kapan saja.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Sambungan Instagram lewat Facebook Page (untuk publikasi)
-- ---------------------------------------------------------------------
alter table public.ig_connections
  add column if not exists via         text not null default 'instagram_login' check (via in ('instagram_login','facebook_page')),
  add column if not exists page_id     text,
  add column if not exists page_name   text,
  add column if not exists can_publish boolean not null default false,
  add column if not exists last_error  text,
  add column if not exists checked_at  timestamptz;

-- pilihan Page sementara saat satu akun Facebook mengelola beberapa Page (token tidak pernah ke browser)
create table public.ig_connect_pending (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  pages       jsonb not null,                    -- [{page_id, page_name, ig_user_id, username, token}]
  scopes      text[] not null default '{}',
  expires_at  timestamptz not null default now() + interval '15 minutes'
);
alter table public.ig_connect_pending enable row level security;
revoke all on public.ig_connect_pending from anon, authenticated;   -- hanya service role

-- status sambungan tanpa membuka token (owner, tim yang ditugaskan, klien pemilik)
create or replace function public.ig_connection_info(p_client uuid)
returns table (connected boolean, via text, username text, page_name text, can_publish boolean, token_expires timestamptz, last_error text, connected_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_staff_on(p_client) or p_client in (select public.my_client_ids())) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  return query select (c.client_id is not null and c.revoked_at is null), c.via, c.username, c.page_name,
                      coalesce(c.can_publish and c.revoked_at is null and c.via = 'facebook_page', false), c.token_expires, c.last_error, c.connected_at
                 from (select 1) x left join ig_connections c on c.client_id = p_client;
end $$;

-- ---------------------------------------------------------------------
-- 2. Slot: kolom publikasi
-- ---------------------------------------------------------------------
alter table public.content_calendar
  add column if not exists publish_mode     text not null default 'auto' check (publish_mode in ('auto','manual')),
  add column if not exists publish_status   text not null default 'idle'
        check (publish_status in ('idle','scheduled','processing','published','failed','manual_due','cancelled')),
  add column if not exists publish_version  int  not null default 0,          -- naik tiap jadwal ulang; job versi lama berhenti sendiri
  add column if not exists publish_media    jsonb not null default '[]',      -- [{asset_id, type:'image'|'video', role:'cover'?}]
  add column if not exists publish_caption  text,                             -- caption final (hook+isi+CTA+hashtag) yang lolos cek akhir
  add column if not exists final_checks     jsonb not null default '[]',      -- [{level, msg}]
  add column if not exists final_gate_id    uuid references public.review_gates(id) on delete set null,
  add column if not exists ig_children      text[] not null default '{}',     -- container anak carousel
  add column if not exists ig_container_id  text,
  add column if not exists ig_media_id      text,
  add column if not exists permalink        text check (permalink is null or permalink ~ '^https://(www\.)?instagram\.com/'),
  add column if not exists published_at     timestamptz,
  add column if not exists publish_attempts int  not null default 0,
  add column if not exists publish_error    text,
  add column if not exists next_try_at      timestamptz;
create index if not exists calendar_publish_due on public.content_calendar (publish_status, publish_at) where publish_status in ('scheduled','processing','manual_due','failed');

-- ---------------------------------------------------------------------
-- 3. Log unggahan
-- ---------------------------------------------------------------------
create table public.publish_logs (
  id        bigint generated always as identity primary key,
  slot_id   uuid not null references public.content_calendar(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  version   int  not null default 0,
  attempt   int  not null default 0,
  step      text not null check (step in ('check','schedule','quota','container','status','publish','permalink','retry','failed','manual','cancel','token','simulasi')),
  ok        boolean not null,
  code      text,                                  -- kode galat Graph API (code/subcode)
  message   text not null,
  detail    jsonb not null default '{}',
  at        timestamptz not null default now()
);
create index publish_logs_slot on public.publish_logs (slot_id, at desc);
alter table public.publish_logs enable row level security;
create policy staff_publog on public.publish_logs for select to authenticated using (public.can_work_on(client_id));
grant select on public.publish_logs to authenticated;

create or replace function public.publog(p_slot uuid, p_step text, p_ok boolean, p_msg text, p_code text default null, p_detail jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into publish_logs (slot_id, client_id, version, attempt, step, ok, code, message, detail)
  select id, client_id, publish_version, publish_attempts, p_step, p_ok, p_code, left(p_msg, 500), coalesce(p_detail, '{}') from content_calendar where id = p_slot;
$$;

-- ---------------------------------------------------------------------
-- 4. Gerbang 3 · cek akhir sebelum tayang
-- ---------------------------------------------------------------------
-- pemeriksaan yang bisa dihitung di database (pemeriksaan visual: rasio, ukuran file → di aplikasi & di Graph API)
create or replace function public.publish_lint(p_format text, p_caption text, p_media jsonb, p_at timestamptz)
returns jsonb language plpgsql immutable as $$
declare out jsonb := '[]'; n_img int; n_vid int; tags int; ments int;
begin
  select count(*) filter (where m->>'type' = 'image' and coalesce(m->>'role','') <> 'cover'),
         count(*) filter (where m->>'type' = 'video') into n_img, n_vid from jsonb_array_elements(coalesce(p_media,'[]')) m;
  tags  := (select count(*) from regexp_matches(coalesce(p_caption,''), '#[[:alnum:]_]+', 'g'));
  ments := (select count(*) from regexp_matches(coalesce(p_caption,''), '@[[:alnum:]_.]+', 'g'));
  if p_format not in ('story') and length(trim(coalesce(p_caption,''))) = 0 then out := out || jsonb_build_object('level','error','msg','Caption masih kosong'); end if;
  if length(coalesce(p_caption,'')) > 2200 then out := out || jsonb_build_object('level','error','msg','Caption lebih dari 2.200 karakter (batas Instagram)'); end if;
  if tags > 30 then out := out || jsonb_build_object('level','error','msg', tags || ' hashtag, Instagram maksimal 30'); end if;
  if ments > 20 then out := out || jsonb_build_object('level','error','msg', ments || ' mention, Instagram maksimal 20'); end if;
  if p_format in ('feed','design','mockup') and n_img <> 1 then out := out || jsonb_build_object('level','error','msg','Post feed butuh tepat 1 gambar final'); end if;
  if p_format = 'carousel' and (n_img + n_vid) not between 2 and 10 then out := out || jsonb_build_object('level','error','msg','Carousel butuh 2–10 slide final'); end if;
  if p_format in ('reels','video') and n_vid <> 1 then out := out || jsonb_build_object('level','error','msg','Reels butuh 1 video final yang sudah disetujui'); end if;
  if p_format = 'story' and (n_img + n_vid) <> 1 then out := out || jsonb_build_object('level','error','msg','Story butuh 1 gambar atau video'); end if;
  if p_at is null then out := out || jsonb_build_object('level','error','msg','Jam tayang belum diisi');
  elsif p_at < now() + interval '2 minutes' then out := out || jsonb_build_object('level','error','msg','Jam tayang sudah lewat atau terlalu mepet, pilih minimal 2 menit dari sekarang'); end if;
  if tags between 16 and 30 then out := out || jsonb_build_object('level','warn','msg', tags || ' hashtag. Boleh, tapi 3–8 yang relevan biasanya lebih efektif'); end if;
  if p_format = 'ads' then out := out || jsonb_build_object('level','warn','msg','Format iklan tidak diunggah organik. Slot ini ditayangkan manual lewat Ads Manager'); end if;
  return out;
end $$;

create or replace function public.publish_auto_ok(p_client uuid, p_format text) returns boolean language sql stable security definer set search_path = public as $$
  select p_format <> 'ads' and exists (select 1 from ig_connections where client_id = p_client and via = 'facebook_page' and can_publish and revoked_at is null);
$$;

create or replace function public.queue_publish(p_slot uuid) returns void language plpgsql security definer set search_path = public as $$
declare s content_calendar;
begin
  update jobs set status = 'cancelled', updated_at = now()
   where type = 'publish_slot' and payload->>'slot_id' = p_slot::text and status in ('queued','failed');
  update content_calendar set publish_version = publish_version + 1, publish_status = 'scheduled', publish_attempts = 0,
         publish_error = null, next_try_at = publish_at, ig_container_id = null, ig_children = '{}', updated_at = now()
   where id = p_slot returning * into s;
  insert into jobs (type, client_id, payload, max_attempts, run_after, idem_key)
  values ('publish_slot', s.client_id, jsonb_build_object('slot_id', s.id, 'version', s.publish_version), 3, s.publish_at, 'pub-' || s.id || '-v' || s.publish_version);
end $$;

-- p_decision: approved | revise. p_media/p_caption/p_at diisi aplikasi (gambar JPEG final disiapkan di browser).
create or replace function public.final_check(p_slot uuid, p_decision text, p_note text default null, p_target text default 'umum',
                                              p_caption text default null, p_media jsonb default null, p_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s content_calendar; gid uuid; lint jsonb; cap text; med jsonb; at timestamptz; mode text; c_name text;
begin
  select * into s from content_calendar where id = p_slot for update;
  if s.id is null then raise exception 'Slot tidak ditemukan' using errcode = 'P0002'; end if;
  if not public.can_work_on(s.client_id) then raise exception 'Hanya owner atau tim yang ditugaskan' using errcode = '42501'; end if;
  if s.status not in ('approved','scheduled') or s.publish_status in ('processing','published') then
    raise exception 'Slot belum disetujui klien atau sedang/sudah tayang' using errcode = '22023'; end if;
  select name into c_name from clients where id = s.client_id;

  if p_decision = 'revise' then
    if length(trim(coalesce(p_note,''))) < 3 then raise exception 'Tulis catatan revisinya' using errcode = '22023'; end if;
    if p_target not in ('copy','design','video','umum') then raise exception 'Target revisi tidak dikenal' using errcode = '22023'; end if;
    insert into review_gates (client_id, target_type, target_id, gate, status, note, decided_by, decided_at, decided_role, period)
    values (s.client_id, 'slot', s.id, 'final', 'changes_requested', p_note, auth.uid(), now(), public.my_role(), s.period) returning id into gid;
    insert into review_items (gate_id, client_id, slot_id, target, note) values (gid, s.client_id, s.id, p_target, p_note);
    update jobs set status = 'cancelled', updated_at = now() where type = 'publish_slot' and payload->>'slot_id' = s.id::text and status in ('queued','failed');
    update content_calendar set status = 'revise', publish_status = 'idle', final_gate_id = gid, updated_at = now() where id = s.id;
    perform public.publog(s.id, 'check', false, 'Cek akhir: dikembalikan untuk revisi (' || p_target || '): ' || p_note);
    perform public.emit_event('revision.route', s.client_id, jsonb_build_object('gate_id', gid));
    perform public.notify(s.client_id, 'team', 'final.revise', 'Cek akhir: ' || coalesce(s.title, 'slot') || ' perlu revisi', p_note, '/dashboard/kalender?client=' || s.client_id);
    return jsonb_build_object('status', 'revise', 'gate_id', gid);
  elsif p_decision <> 'approved' then raise exception 'Keputusan tidak dikenal' using errcode = '22023';
  end if;

  cap := coalesce(p_caption, s.publish_caption);
  med := coalesce(p_media, s.publish_media);
  at  := coalesce(p_at, s.publish_at);
  lint := public.publish_lint(s.format, cap, med, at);
  -- aset harus milik klien ini
  if exists (select 1 from jsonb_array_elements(med) m where not exists (select 1 from assets a where a.id = (m->>'asset_id')::uuid and a.client_id = s.client_id)) then
    lint := lint || jsonb_build_object('level','error','msg','Ada file yang bukan milik klien ini');
  end if;
  if exists (select 1 from jsonb_array_elements(lint) l where l->>'level' = 'error') then
    update content_calendar set final_checks = lint where id = s.id;
    perform public.publog(s.id, 'check', false, 'Cek akhir belum lolos: ' || (select string_agg(l->>'msg', '; ') from jsonb_array_elements(lint) l where l->>'level' = 'error'));
    return jsonb_build_object('status', 'blocked', 'checks', lint);
  end if;
  mode := case when public.publish_auto_ok(s.client_id, s.format) then 'auto' else 'manual' end;
  insert into review_gates (client_id, target_type, target_id, gate, status, note, decided_by, decided_at, decided_role, period, summary)
  values (s.client_id, 'slot', s.id, 'final', 'approved', p_note, auth.uid(), now(), public.my_role(), s.period,
          jsonb_build_object('caption', left(cap, 300), 'media', med, 'publish_at', at, 'mode', mode)) returning id into gid;
  update content_calendar set status = 'scheduled', publish_caption = cap, publish_media = med, publish_at = at, publish_mode = mode,
         final_checks = lint, final_gate_id = gid, updated_at = now() where id = s.id;
  perform public.queue_publish(s.id);
  perform public.publog(s.id, 'schedule', true, 'Lolos cek akhir. Dijadwalkan ' || to_char(at at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB · ' ||
                        case mode when 'auto' then 'unggah otomatis lewat Meta Graph API' else 'unggah manual (akun belum tersambung lewat Facebook Page)' end);
  return jsonb_build_object('status', 'scheduled', 'mode', mode, 'gate_id', gid, 'checks', lint);
end $$;

-- jadwal ulang / tunda / coba lagi / tandai tayang manual
create or replace function public.publish_action(p_slot uuid, p_action text, p_at timestamptz default null, p_permalink text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s content_calendar;
begin
  select * into s from content_calendar where id = p_slot for update;
  if s.id is null then raise exception 'Slot tidak ditemukan' using errcode = 'P0002'; end if;
  if not public.can_work_on(s.client_id) then raise exception 'Hanya owner atau tim yang ditugaskan' using errcode = '42501'; end if;
  if s.publish_status = 'published' and p_action <> 'manual' then raise exception 'Konten sudah tayang' using errcode = '22023'; end if;
  if p_action = 'reschedule' then
    if p_at is null or p_at < now() + interval '2 minutes' then raise exception 'Pilih jam tayang minimal 2 menit dari sekarang' using errcode = '22023'; end if;
    if s.publish_status = 'processing' then raise exception 'Sedang diunggah, tunggu sebentar' using errcode = '22023'; end if;
    update content_calendar set publish_at = p_at, updated_at = now() where id = s.id;
    if s.publish_status in ('scheduled','failed','manual_due') then perform public.queue_publish(s.id); end if;
    perform public.publog(s.id, 'schedule', true, 'Jadwal diubah ke ' || to_char(p_at at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB');
  elsif p_action = 'cancel' then
    if s.publish_status = 'processing' then raise exception 'Sedang diunggah, tidak bisa dibatalkan' using errcode = '22023'; end if;
    update jobs set status = 'cancelled', updated_at = now() where type = 'publish_slot' and payload->>'slot_id' = s.id::text and status in ('queued','failed');
    update content_calendar set publish_status = 'cancelled', status = 'approved', publish_version = publish_version + 1, updated_at = now() where id = s.id;
    perform public.publog(s.id, 'cancel', true, 'Jadwal tayang dibatalkan. Slot tidak dihitung sampai dijadwalkan lagi');
  elsif p_action = 'retry' then
    if s.publish_status not in ('failed','manual_due') then raise exception 'Hanya untuk unggahan yang gagal' using errcode = '22023'; end if;
    update content_calendar set publish_at = greatest(coalesce(p_at, now() + interval '1 minute'), now() + interval '1 minute'),
           publish_mode = case when public.publish_auto_ok(s.client_id, s.format) then 'auto' else 'manual' end where id = s.id;
    perform public.queue_publish(s.id);
    perform public.publog(s.id, 'retry', true, 'Dicoba lagi secara manual oleh ' || coalesce(public.my_role(), 'sistem'));
  elsif p_action = 'manual' then
    if coalesce(p_permalink, '') !~ '^https://(www\.)?instagram\.com/' then raise exception 'Tempel tautan postingan Instagram (https://www.instagram.com/…)' using errcode = '22023'; end if;
    update jobs set status = 'cancelled', updated_at = now() where type = 'publish_slot' and payload->>'slot_id' = s.id::text and status in ('queued','failed');
    update content_calendar set status = 'published', publish_status = 'published', permalink = p_permalink, published_at = coalesce(published_at, now()),
           publish_error = null, updated_at = now() where id = s.id;
    perform public.publog(s.id, 'manual', true, 'Ditandai sudah tayang (unggah manual): ' || p_permalink);
  else raise exception 'Aksi tidak dikenal' using errcode = '22023';
  end if;
  return (select jsonb_build_object('publish_status', publish_status, 'publish_at', publish_at) from content_calendar where id = s.id);
end $$;

-- ---------------------------------------------------------------------
-- 5. Selesai tayang → kabari, tutup periode, lepas testimoni
-- ---------------------------------------------------------------------
create table public.period_completions (
  client_id  uuid not null references public.clients(id) on delete cascade,
  period     text not null,
  done_at    timestamptz not null default now(),
  source     text not null default 'schedule' check (source in ('schedule','owner')),
  primary key (client_id, period)
);
alter table public.period_completions enable row level security;
create policy staff_pc on public.period_completions for select to authenticated using (public.can_work_on(client_id) or client_id in (select public.my_client_ids()));
grant select on public.period_completions to authenticated;

-- semua slot periode (kecuali iklan & yang dibatalkan) sudah tayang
create or replace function public.period_schedule_done(p_client uuid, p_period text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from content_calendar where client_id = p_client and period = p_period and format <> 'ads' and publish_status <> 'cancelled')
     and not exists (select 1 from content_calendar where client_id = p_client and period = p_period and format <> 'ads'
                     and publish_status <> 'cancelled' and status <> 'published');
$$;

create or replace function public.release_testimonials(p_client uuid, p_period text) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update testimonials set status = 'approved', shown_at = now(), updated_at = now()
   where client_id = p_client and (period = p_period or period is null) and status = 'waiting' and consent_mode <> 'private';
  get diagnostics n = row_count;
  if n > 0 then perform public.notify(p_client, 'client', 'testimonial.shown', 'Your testimonial is now live on our website',
                 'Thank you for your permission. You can withdraw it at any time from the portal.', '/portal/' || p_client); end if;
  return n;
end $$;

create or replace function public.complete_period(p_client uuid, p_period text, p_source text default 'schedule') returns void language plpgsql security definer set search_path = public as $$
begin
  insert into period_completions (client_id, period, source) values (p_client, p_period, p_source) on conflict do nothing;
  if found then
    perform public.notify(p_client, 'client', 'period.done', 'All content for ' || p_period || ' is now live', 'Thank you for trusting us with your content.', '/portal/' || p_client);
    perform public.notify(p_client, 'team', 'period.done', 'Jadwal ' || p_period || ' selesai', 'Semua slot sudah tayang. Saatnya siapkan laporan bulanan.', '/dashboard/kalender?client=' || p_client);
    perform public.emit_event('period.completed', p_client, jsonb_build_object('period', p_period, 'source', p_source));
  end if;
  perform public.release_testimonials(p_client, p_period);
end $$;

-- owner: proyek tanpa jadwal tayang (mis. desain/branding saja) ditandai selesai manual
create or replace function public.owner_complete_period(p_client uuid, p_period text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Hanya owner' using errcode = '42501'; end if;
  if p_period !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Periode tidak valid' using errcode = '22023'; end if;
  perform public.complete_period(p_client, p_period, 'owner');
end $$;

create or replace function public.on_slot_published() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    perform public.notify(new.client_id, 'client', 'slot.published', '"' || coalesce(new.title, 'New content') || '" is now live',
                          coalesce('View on Instagram: ' || new.permalink, 'Now live on Instagram.'), '/portal/' || new.client_id);
    perform public.emit_event('slot.published', new.client_id, jsonb_build_object('slot_id', new.id, 'permalink', new.permalink));
  end if;
  if new.period is not null and (new.status = 'published' or new.publish_status = 'cancelled')
     and public.period_schedule_done(new.client_id, new.period) then
    perform public.complete_period(new.client_id, new.period, 'schedule');
  end if;
  return new;
end $$;
create trigger calendar_published after update of status, publish_status on public.content_calendar
  for each row when (new.status is distinct from old.status or new.publish_status is distinct from old.publish_status)
  execute function public.on_slot_published();

-- ---------------------------------------------------------------------
-- 6. Testimoni
-- ---------------------------------------------------------------------
alter table public.testimonials drop constraint if exists testimonials_status_check;
alter table public.testimonials add constraint testimonials_status_check check (status in ('pending','waiting','approved','hidden'));
-- pending = hanya untuk tim (izin privat) · waiting = diizinkan, menunggu jadwal tayang selesai · approved = tampil · hidden = disembunyikan owner
alter table public.testimonials
  add column if not exists period        text,
  add column if not exists invoice_id    uuid references public.invoices(id) on delete set null,
  add column if not exists highlights    text[] not null default '{}',
  add column if not exists shown_at      timestamptz,
  add column if not exists hidden_reason text,
  add column if not exists updated_at    timestamptz not null default now();
create unique index if not exists testimonials_one_per_invoice on public.testimonials (invoice_id) where invoice_id is not null;

-- invoice yang membuka form testimoni: bukti bayar sudah dikirim (manual) atau gateway lunas
create or replace function public.testimonial_slot(p_client uuid)
returns table (invoice_id uuid, invoice_number text, period text, testimonial_id uuid, status text, consent_mode text, project_done boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (p_client in (select public.my_client_ids()) or public.is_staff_on(p_client)) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  return query
    select i.id, i.number, coalesce(i.period, to_char(coalesce(i.issued_on, (i.created_at at time zone 'Asia/Jakarta')::date), 'YYYY-MM')), t.id, t.status, t.consent_mode,
           exists (select 1 from period_completions pc where pc.client_id = p_client and pc.period = coalesce(i.period, to_char(coalesce(i.issued_on, (i.created_at at time zone 'Asia/Jakarta')::date), 'YYYY-MM')))
      from invoices i
      left join testimonials t on t.invoice_id = i.id
     where i.client_id = p_client and i.status <> 'void'
       and exists (select 1 from payments p where p.invoice_id = i.id and (p.claimed_at is not null or p.status = 'paid'))
     order by i.created_at desc limit 1;
end $$;

create or replace function public.submit_testimonial(p_client uuid, p_invoice uuid, p_name text, p_role text, p_quote text, p_rating int,
                                                     p_consent text, p_highlights text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare per text; tid uuid; st text; done boolean; prev testimonials;
begin
  if p_client not in (select public.my_client_ids()) then raise exception 'Testimoni hanya bisa diisi oleh klien' using errcode = '42501'; end if;
  if not exists (select 1 from invoices i where i.id = p_invoice and i.client_id = p_client
                   and exists (select 1 from payments p where p.invoice_id = i.id and (p.claimed_at is not null or p.status = 'paid'))) then
    raise exception 'Form testimoni terbuka setelah bukti pembayaran dikirim' using errcode = '22023'; end if;
  if p_consent not in ('named','anon','private') then raise exception 'Pilih izin tampil' using errcode = '22023'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pilih 1 sampai 5 bintang' using errcode = '22023'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'Isi nama yang ditampilkan' using errcode = '22023'; end if;
  select coalesce(period, to_char(coalesce(issued_on, (created_at at time zone 'Asia/Jakarta')::date), 'YYYY-MM')) into per from invoices where id = p_invoice;
  done := exists (select 1 from period_completions where client_id = p_client and period = per);
  select * into prev from testimonials where invoice_id = p_invoice;
  if prev.id is not null and prev.status = 'hidden' then raise exception 'Testimoni ini sudah ditinjau tim. Hubungi kami untuk mengubahnya' using errcode = '22023'; end if;
  st := case when p_consent = 'private' then 'pending' when done then 'approved' else 'waiting' end;
  insert into testimonials (client_id, invoice_id, period, name, role, quote, rating, consent_mode, highlights, status, shown_at)
  values (p_client, p_invoice, per, trim(p_name), nullif(trim(coalesce(p_role,'')), ''), trim(p_quote), p_rating, p_consent,
          coalesce(p_highlights[1:5], '{}'), st, case when st = 'approved' then now() end)
  on conflict (invoice_id) where invoice_id is not null do update
     set name = excluded.name, role = excluded.role, quote = excluded.quote, rating = excluded.rating, consent_mode = excluded.consent_mode,
         highlights = excluded.highlights, status = excluded.status, shown_at = case when excluded.status = 'approved' then coalesce(testimonials.shown_at, now()) end,
         updated_at = now()
  returning id into tid;
  if prev.id is null then
    perform public.notify(p_client, 'team', 'testimonial.new', 'Testimoni baru ' || p_rating || '/5',
                          left(trim(p_quote), 160) || case p_consent when 'private' then ' (hanya untuk tim)' else '' end, '/dashboard/klien');
  end if;
  return jsonb_build_object('id', tid, 'status', st, 'period', per, 'project_done', done);
end $$;

-- klien menarik / memberi izin tampil
create or replace function public.set_testimonial_consent(p_id uuid, p_consent text) returns text language plpgsql security definer set search_path = public as $$
declare t testimonials; st text;
begin
  select * into t from testimonials where id = p_id for update;
  if t.id is null or t.client_id not in (select public.my_client_ids()) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if p_consent not in ('named','anon','private') then raise exception 'Pilih izin tampil' using errcode = '22023'; end if;
  st := case when t.status = 'hidden' then 'hidden' when p_consent = 'private' then 'pending'
             when exists (select 1 from period_completions where client_id = t.client_id and period = t.period) then 'approved' else 'waiting' end;
  update testimonials set consent_mode = p_consent, status = st, shown_at = case when st = 'approved' then coalesce(shown_at, now()) end, updated_at = now() where id = p_id;
  return st;
end $$;

-- owner: sembunyikan / tampilkan lagi (isi tidak pernah disunting)
create or replace function public.moderate_testimonial(p_id uuid, p_action text, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare t testimonials; st text;
begin
  if not public.is_owner() then raise exception 'Hanya owner' using errcode = '42501'; end if;
  select * into t from testimonials where id = p_id for update;
  if t.id is null then raise exception 'Testimoni tidak ditemukan' using errcode = 'P0002'; end if;
  if p_action = 'hide' then st := 'hidden';
  elsif p_action = 'show' then
    if t.consent_mode = 'private' then raise exception 'Klien tidak mengizinkan testimoni ini tampil' using errcode = '22023'; end if;
    st := case when t.client_id is null or t.period is null
                 or exists (select 1 from period_completions where client_id = t.client_id and period = t.period) then 'approved' else 'waiting' end;
  else raise exception 'Aksi tidak dikenal' using errcode = '22023'; end if;
  update testimonials set status = st, hidden_reason = case when st = 'hidden' then p_reason end,
         shown_at = case when st = 'approved' then coalesce(shown_at, now()) end, updated_at = now() where id = p_id;
  return st;
end $$;

-- tampilan publik: nama disamarkan untuk mode "anon", tanpa client_id/invoice
drop policy if exists publik_testi on public.testimonials;
drop policy if exists klien_testi_add on public.testimonials;
revoke select on public.testimonials from anon;
create or replace view public.testimonials_public as
  select t.id,
         case when t.consent_mode = 'anon'
              then coalesce((select string_agg(upper(left(w, 1)) || '.', '') from regexp_split_to_table(trim(t.name), '\s+') w), 'Klien')
              else t.name end as display_name,
         case when t.consent_mode = 'anon' then coalesce('Pemilik ' || nullif(c.business_type, ''), 'Klien Suspend-cy') else t.role end as display_role,
         t.quote, t.rating, t.highlights, coalesce(t.shown_at, t.created_at) as shown_at
    from public.testimonials t left join public.clients c on c.id = t.client_id
   where t.status = 'approved' and t.consent_mode <> 'private';
grant select on public.testimonials_public to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Rute event, hak akses
-- ---------------------------------------------------------------------
insert into public.job_routes (event_type, job_type, delay_s) values
  ('ig.page_connected', 'run_intake', 0)
on conflict do nothing;

revoke all on function public.publog(uuid,text,boolean,text,text,jsonb), public.queue_publish(uuid), public.complete_period(uuid,text,text),
  public.release_testimonials(uuid,text), public.publish_auto_ok(uuid,text) from public, anon, authenticated;
grant execute on function public.ig_connection_info(uuid), public.final_check(uuid,text,text,text,text,jsonb,timestamptz),
  public.publish_action(uuid,text,timestamptz,text), public.owner_complete_period(uuid,text), public.testimonial_slot(uuid),
  public.submit_testimonial(uuid,uuid,text,text,text,int,text,text[]), public.set_testimonial_consent(uuid,text),
  public.moderate_testimonial(uuid,text,text), public.publish_lint(text,text,jsonb,timestamptz), public.period_schedule_done(uuid,text) to authenticated;
