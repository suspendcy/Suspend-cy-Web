-- =====================================================================
-- 0009 · TAHAP 9 — Review & Approval dua gerbang + notifikasi
-- Gerbang 1 (internal_qc): owner/tim menyetujui, merevisi, atau menolak STRATEGI dan FEED satu periode.
--   Revisi → catatan per item dikembalikan ke agen terkait (strategi, copywriter, desain, editor video).
-- Gerbang 2 (client_review): klien menyetujui atau meminta revisi lewat portal. Ronde dihitung terhadap
--   batas revisi paket; di luar jatah = revisi tambahan yang dikonfirmasi owner dulu.
-- Setiap perubahan status → notifikasi in-app + email/WhatsApp ke tim dan/atau klien.
-- =====================================================================

-- 1. Gerbang: target baru, status ditolak, data ronde
alter table public.review_gates drop constraint if exists review_gates_target_type_check;
alter table public.review_gates add constraint review_gates_target_type_check check (target_type in ('slot','spec','asset','stage','mockup','strategy','feed'));
alter table public.review_gates drop constraint if exists review_gates_status_check;
alter table public.review_gates add constraint review_gates_status_check check (status in ('pending','approved','changes_requested','rejected'));
alter table public.review_gates
  add column if not exists period          text,
  add column if not exists summary         jsonb not null default '{}',   -- cuplikan versi copy/desain/video yang direview
  add column if not exists extra           boolean not null default false, -- revisi di luar jatah paket
  add column if not exists extra_confirmed boolean,
  add column if not exists decided_role    text;
alter table public.strategies drop constraint if exists strategies_status_check;
alter table public.strategies add constraint strategies_status_check check (status in ('draft','approved','rejected'));
alter table public.strategies add column if not exists revision_note text;

-- 2. Catatan per item (riwayat revisi)
create table public.review_items (
  id          uuid primary key default gen_random_uuid(),
  gate_id     uuid not null references public.review_gates(id) on delete cascade,
  client_id   uuid not null references public.clients(id) on delete cascade,
  slot_id     uuid references public.content_calendar(id) on delete set null,
  target      text not null check (target in ('strategy','copy','design','video','umum')),
  note        text not null check (length(trim(note)) >= 3 and length(note) <= 1000),
  routed_at   timestamptz,            -- sudah dikirim ke agen / tim
  resolved_at timestamptz,            -- versi baru sudah jadi
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index review_items_gate on public.review_items (gate_id);

-- 3. Notifikasi (satu baris per kejadian; dibaca per pengguna)
create table public.notifications (
  id         bigint generated always as identity primary key,
  client_id  uuid references public.clients(id) on delete cascade,
  audience   text not null check (audience in ('team','client')),
  kind       text not null,
  title      text not null,
  body       text,
  link       text,
  created_at timestamptz not null default now()
);
create index notifications_client on public.notifications (client_id, created_at desc);
create table public.notification_reads (
  notification_id bigint not null references public.notifications(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (notification_id, user_id)
);

create or replace function public.notify(p_client uuid, p_audience text, p_kind text, p_title text, p_body text, p_link text) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  insert into notifications (client_id, audience, kind, title, body, link) values (p_client, p_audience, p_kind, p_title, p_body, p_link) returning id into nid;
  perform public.emit_event('notify.sent', p_client, jsonb_build_object('notification_id', nid, 'audience', p_audience));
  return nid;
end $$;

-- batas revisi klien: override klien → batas terbesar dari layanan yang diambil → 2
create or replace function public.client_rev_limit(p_client uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select rev_limit from clients where id = p_client),
                  (select max(s.rev_limit) from client_services cs join services s on s.id = cs.service_id where cs.client_id = p_client), 2);
$$;
create or replace function public.is_staff_on(p_client uuid) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is null or public.can_work_on(p_client);   -- auth.uid() kosong = server/agen (service role)
$$;

-- 4. Gerbang 1 · STRATEGI ------------------------------------------------
-- draf strategi baru/berubah → gerbang internal terbuka (ronde berikutnya)
create or replace function public.on_strategy_draft() returns trigger language plpgsql security definer set search_path = public as $$
declare r int;
begin
  if new.status = 'draft' and (tg_op = 'INSERT' or old.plan is distinct from new.plan or old.status <> 'draft')
     and not exists (select 1 from review_gates where target_type = 'strategy' and target_id = new.id and gate = 'internal_qc' and status = 'pending') then
    select count(*) + 1 into r from review_gates where target_type = 'strategy' and target_id = new.id and gate = 'internal_qc';
    insert into review_gates (client_id, target_type, target_id, gate, round, round_limit, period, summary)
      values (new.client_id, 'strategy', new.id, 'internal_qc', r, 99, new.period, jsonb_build_object('engine', new.engine, 'pillars', new.plan->'pillars', 'slots', jsonb_array_length(coalesce(new.plan->'slots','[]'))));
    perform public.notify(new.client_id, 'team', 'strategy.review', 'Strategi ' || new.period || ' menunggu Gerbang 1', 'Agent Strategi menyusun draf (ronde ' || r || '). Setujui, revisi, atau tolak.', '/dashboard/kalender?client=' || new.client_id || '&month=' || new.period);
  end if;
  return new;
end $$;
create trigger strategy_draft_gate after insert or update of plan, status on public.strategies for each row execute function public.on_strategy_draft();

create or replace function public.review_strategy(p_strategy uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare st strategies; g review_gates; cname text;
begin
  select * into st from strategies where id = p_strategy for update;
  if st.id is null then raise exception 'Strategi tidak ditemukan' using errcode = 'P0002'; end if;
  if not public.can_work_on(st.client_id) then raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  if p_decision not in ('approved','changes_requested','rejected') then raise exception 'Putusan tidak dikenal' using errcode = '22023'; end if;
  if p_decision <> 'approved' and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Tulis catatannya (minimal 5 huruf)' using errcode = '22023'; end if;
  select * into g from review_gates where target_type = 'strategy' and target_id = st.id and gate = 'internal_qc' and status = 'pending' for update;
  if g.id is null then
    insert into review_gates (client_id, target_type, target_id, gate, round, round_limit, period) values (st.client_id, 'strategy', st.id, 'internal_qc', 1, 99, st.period) returning * into g;
  end if;
  update review_gates set status = p_decision, note = p_note, decided_by = auth.uid(), decided_at = now(), decided_role = public.my_role() where id = g.id;
  select name into cname from clients where id = st.client_id;
  if p_decision = 'approved' then
    perform public.apply_strategy(st.id);
    perform public.notify(st.client_id, 'team', 'strategy.approved', 'Strategi ' || st.period || ' disetujui · ' || cname, 'Slot masuk Kalender; Copywriter mulai menulis.', '/dashboard/kalender?client=' || st.client_id || '&month=' || st.period);
  else
    insert into review_items (gate_id, client_id, target, note) values (g.id, st.client_id, 'strategy', p_note);
    update strategies set revision_note = p_note, status = case when p_decision = 'rejected' then 'rejected' else status end, updated_at = now() where id = st.id;
    perform public.emit_event(case when p_decision = 'rejected' then 'strategy.rejected' else 'strategy.revise' end, st.client_id,
      jsonb_build_object('strategy_id', st.id, 'period', st.period, 'note', p_note, 'gate_id', g.id));
    perform public.notify(st.client_id, 'team', 'strategy.' || p_decision, 'Strategi ' || st.period || case when p_decision = 'rejected' then ' ditolak' else ' direvisi' end || ' · ' || cname,
      'Catatan: ' || p_note || '. Agent Strategi menyusun ' || case when p_decision = 'rejected' then 'ulang dari awal.' else 'versi baru dengan catatan ini.' end, '/dashboard/kalender?client=' || st.client_id);
  end if;
end $$;

-- 5. Gerbang 1 · FEED ----------------------------------------------------
-- kesiapan feed satu periode: semua slot non-story punya copy disetujui + desain terbaru
create or replace function public.feed_status(p_strategy uuid) returns jsonb language sql stable security definer set search_path = public as $$
  with s as (select c.id, c.format, c.copy_status, c.copy_version,
               (select max(version) from designs d where d.slot_id = c.id) as design_v,
               (select status from video_edits v where v.slot_id = c.id order by version desc limit 1) as video_status,
               (select max(version) from video_edits v where v.slot_id = c.id) as video_v
             from content_calendar c join strategies st on st.client_id = c.client_id and st.period = c.period
             where st.id = p_strategy and c.format <> 'story')
  select jsonb_build_object('total', count(*), 'copy_ok', count(*) filter (where copy_status = 'approved'), 'designed', count(*) filter (where design_v is not null),
         'ready', count(*) > 0 and bool_and(copy_status = 'approved' and design_v is not null),
         'slots', coalesce(jsonb_agg(jsonb_build_object('slot_id', id, 'format', format, 'copy_v', copy_version, 'design_v', design_v, 'video_v', video_v, 'video_status', video_status)), '[]'))
  from s;
$$;

create or replace function public.submit_feed(p_strategy uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare st strategies; fs jsonb; gid uuid; r int; cname text;
begin
  select * into st from strategies where id = p_strategy;
  if st.id is null or st.status <> 'approved' then raise exception 'Strategi periode ini belum disetujui' using errcode = '22023'; end if;
  if not public.is_staff_on(st.client_id) then raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  if exists (select 1 from review_gates where target_type = 'feed' and target_id = st.id and status = 'pending') then raise exception 'Feed periode ini sedang direview' using errcode = '22023'; end if;
  fs := public.feed_status(st.id);
  if not (fs->>'ready')::boolean then raise exception 'Feed belum lengkap: % dari % slot copy disetujui, % berdesain', fs->>'copy_ok', fs->>'total', fs->>'designed' using errcode = '22023'; end if;
  select count(*) + 1 into r from review_gates where target_type = 'feed' and target_id = st.id and gate = 'internal_qc';
  insert into review_gates (client_id, target_type, target_id, gate, round, round_limit, period, summary)
    values (st.client_id, 'feed', st.id, 'internal_qc', r, 99, st.period, fs) returning id into gid;
  update review_items set resolved_at = now() where client_id = st.client_id and resolved_at is null and routed_at is not null
    and gate_id in (select id from review_gates where target_type = 'feed' and target_id = st.id);
  select name into cname from clients where id = st.client_id;
  perform public.notify(st.client_id, 'team', 'feed.review', 'Feed ' || st.period || ' menunggu Gerbang 1 · ' || cname, (fs->>'total') || ' slot siap dicek sebelum dikirim ke klien (ronde ' || r || ').', '/dashboard/kalender?client=' || st.client_id || '&month=' || st.period);
  return gid;
end $$;

-- satu putusan gerbang feed (internal oleh owner/tim, klien oleh anggota klien). p_items = [{slot_id, target, note}]
create or replace function public.review_feed(p_gate uuid, p_decision text, p_note text default null, p_items jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public as $$
declare g review_gates; st strategies; it jsonb; n int := 0; cr int; lim int; cname text; v_extra boolean := false; cg uuid;
begin
  select * into g from review_gates where id = p_gate for update;
  if g.id is null or g.target_type <> 'feed' then raise exception 'Review tidak ditemukan' using errcode = 'P0002'; end if;
  if g.status <> 'pending' then raise exception 'Review ini sudah diputuskan' using errcode = '22023'; end if;
  if g.gate = 'internal_qc' and not public.can_work_on(g.client_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if g.gate = 'client_review' and not (public.is_owner() or g.client_id in (select public.my_client_ids())) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if p_decision not in ('approved','changes_requested','rejected') or (g.gate = 'client_review' and p_decision = 'rejected') then raise exception 'Putusan tidak dikenal' using errcode = '22023'; end if;
  if p_decision = 'changes_requested' and jsonb_array_length(coalesce(p_items, '[]')) = 0 and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Tulis catatan revisinya, per konten atau umum' using errcode = '22023'; end if;
  if p_decision = 'rejected' and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Tulis alasan penolakan' using errcode = '22023'; end if;
  select * into st from strategies where id = g.target_id;
  select name into cname from clients where id = g.client_id;
  -- revisi klien di luar jatah paket → ditahan sampai owner mengonfirmasi (biaya tambahan)
  if g.gate = 'client_review' and p_decision = 'changes_requested' and g.round > g.round_limit then v_extra := true; end if;
  update review_gates set status = p_decision, note = p_note, decided_by = auth.uid(), decided_at = now(), decided_role = public.my_role(), extra = v_extra, extra_confirmed = case when v_extra then null else extra_confirmed end where id = g.id;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]')) loop
    if (it->>'slot_id') is not null and not exists (select 1 from content_calendar where id = (it->>'slot_id')::uuid and client_id = g.client_id) then raise exception 'Slot tidak sesuai' using errcode = '22023'; end if;
    insert into review_items (gate_id, client_id, slot_id, target, note)
      values (g.id, g.client_id, (it->>'slot_id')::uuid, coalesce(nullif(it->>'target',''), 'umum'), it->>'note');
    n := n + 1;
  end loop;
  if p_decision = 'changes_requested' and n = 0 then insert into review_items (gate_id, client_id, target, note) values (g.id, g.client_id, 'umum', p_note); end if;

  if p_decision = 'approved' and g.gate = 'internal_qc' then
    update designs set status = 'approved', decided_at = now() where id in (select distinct on (slot_id, frame) id from designs where slot_id in (select (x->>'slot_id')::uuid from jsonb_array_elements(g.summary->'slots') x) order by slot_id, frame, version desc) and status <> 'approved';
    select count(*) + 1 into cr from review_gates where target_type = 'feed' and target_id = g.target_id and gate = 'client_review';
    lim := public.client_rev_limit(g.client_id);
    insert into review_gates (client_id, target_type, target_id, gate, round, round_limit, period, summary)
      values (g.client_id, 'feed', g.target_id, 'client_review', cr, lim, g.period, g.summary) returning id into cg;
    update content_calendar set status = 'review' where client_id = g.client_id and period = g.period and format <> 'story' and status in ('draft','ready','revise');
    perform public.notify(g.client_id, 'team', 'feed.sent', 'Feed ' || g.period || ' dikirim ke klien · ' || cname, 'Lolos Gerbang 1. Menunggu tanggapan klien (revisi ' || least(cr, lim) || ' dari ' || lim || ').', '/dashboard/kalender?client=' || g.client_id);
    perform public.notify(g.client_id, 'client', 'feed.review', 'Your ' || g.period || ' content plan is ready for review', 'Please approve it or leave notes on individual posts. Revisions included in your package: ' || lim || '.', '/portal/' || g.client_id || '/review/' || cg);
  elsif p_decision = 'approved' then
    update content_calendar set status = 'approved' where client_id = g.client_id and period = g.period and format <> 'story' and status in ('review','revise');
    perform public.emit_event('review.approved', g.client_id, jsonb_build_object('gate_id', g.id, 'target_type', 'feed', 'target_id', g.target_id, 'round', g.round));
    perform public.notify(g.client_id, 'team', 'feed.client_approved', cname || ' menyetujui feed ' || g.period, 'Lanjut produksi & penjadwalan posting.', '/dashboard/kalender?client=' || g.client_id);
    perform public.notify(g.client_id, 'client', 'feed.approved', 'Thank you, the ' || g.period || ' feed is approved', 'We are moving on to production and scheduling, and will let you know when content goes live.', '/portal/' || g.client_id);
  elsif p_decision = 'rejected' then
    update content_calendar set status = 'revise' where client_id = g.client_id and period = g.period and format <> 'story';
    perform public.emit_event('feed.rejected', g.client_id, jsonb_build_object('gate_id', g.id, 'strategy_id', g.target_id, 'period', g.period, 'note', p_note));
    perform public.notify(g.client_id, 'team', 'feed.rejected', 'Feed ' || g.period || ' ditolak di Gerbang 1 · ' || cname, 'Alasan: ' || p_note || '. Copywriter & Agent Desain menulis ulang semua slot.', '/dashboard/kalender?client=' || g.client_id);
  else
    update content_calendar set status = 'revise' where id in (select slot_id from review_items where gate_id = g.id and slot_id is not null);
    if v_extra then
      perform public.notify(g.client_id, 'team', 'feed.extra', 'Revisi tambahan diminta ' || cname || ' (ronde ' || g.round || ' > jatah ' || g.round_limit || ')', 'Konfirmasi dulu ke klien soal biaya, lalu tekan "Proses revisi tambahan".', '/dashboard/kalender?client=' || g.client_id);
      perform public.notify(g.client_id, 'client', 'feed.extra', 'We have received your revision notes', 'The revisions included in your package have been used, so our team will contact you about this additional revision before starting.', '/portal/' || g.client_id);
    else
      perform public.emit_event('revision.route', g.client_id, jsonb_build_object('gate_id', g.id));
      perform public.notify(g.client_id, 'team', 'feed.changes', case when g.gate = 'client_review' then cname || ' minta revisi feed ' || g.period || ' (ronde ' || g.round || '/' || g.round_limit || ')' else 'Feed ' || g.period || ' direvisi di Gerbang 1 · ' || cname end,
        greatest(n, 1) || ' catatan dikembalikan ke agen terkait. Kirim ulang ke Gerbang 1 setelah versi baru jadi.', '/dashboard/kalender?client=' || g.client_id);
      if g.gate = 'client_review' then perform public.notify(g.client_id, 'client', 'feed.changes', 'We are working on your revision notes', 'Revision ' || g.round || ' of ' || g.round_limit || '. We will let you know as soon as the new version is ready for review.', '/portal/' || g.client_id); end if;
    end if;
  end if;
  return jsonb_build_object('items', n, 'extra', v_extra, 'client_gate', cg);
end $$;

-- owner mengonfirmasi revisi tambahan (sudah disepakati biaya) → diteruskan ke agen
create or replace function public.confirm_extra_revision(p_gate uuid) returns void language plpgsql security definer set search_path = public as $$
declare g review_gates;
begin
  if not public.is_owner() then raise exception 'Hanya owner' using errcode = '42501'; end if;
  select * into g from review_gates where id = p_gate for update;
  if g.id is null or not g.extra or g.extra_confirmed is not null then raise exception 'Tidak ada revisi tambahan yang menunggu' using errcode = '22023'; end if;
  update review_gates set extra_confirmed = true where id = g.id;
  perform public.emit_event('revision.route', g.client_id, jsonb_build_object('gate_id', g.id));
  perform public.notify(g.client_id, 'client', 'feed.extra_ok', 'Work on your additional revision has started', 'Thank you for confirming. We will let you know when the new version is ready.', '/portal/' || g.client_id);
end $$;

-- penanda item sudah diteruskan (dipakai handler)
create or replace function public.mark_items_routed(p_gate uuid) returns setof public.review_items language sql security definer set search_path = public as $$
  update review_items set routed_at = now() where gate_id = p_gate and routed_at is null returning *;
$$;
revoke execute on function public.mark_items_routed(uuid), public.notify(uuid,text,text,text,text,text) from public, anon, authenticated;

-- notifikasi tambahan dari gerbang slot/copy lama (decide_gate) → tetap memberi kabar
create or replace function public.on_video_status_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('approved','changes') and old.status = 'review' then
    perform public.notify(new.client_id, 'team', 'video.' || new.status, 'Video v' || new.version || case when new.status = 'approved' then ' disetujui' else ' perlu revisi' end, coalesce(new.note, ''), '/dashboard/kalender?client=' || new.client_id);
  end if;
  return new;
end $$;
create trigger video_status_notify after update of status on public.video_edits for each row execute function public.on_video_status_notify();

insert into public.job_routes (event_type, job_type, delay_s) values
  ('strategy.revise',   'plan_strategy',      0),
  ('strategy.rejected', 'plan_strategy',      0),
  ('revision.route',    'route_revisions',    0),
  ('feed.rejected',     'rewrite_feed',       0),
  ('notify.sent',       'deliver_notification', 0)
on conflict do nothing;

-- 6. RLS
alter table public.review_items enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
create policy owner_all on public.review_items for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy tim_items on public.review_items for select to authenticated using (public.can_work_on(client_id));
create policy klien_items on public.review_items for select to authenticated using (client_id in (select public.my_client_ids()) and gate_id in (select id from review_gates where gate = 'client_review'));
create policy owner_notif on public.notifications for select to authenticated using (public.is_owner() and audience = 'team');
create policy tim_notif on public.notifications for select to authenticated using (audience = 'team' and public.my_role() = 'tim' and public.can_work_on(client_id));
create policy klien_notif on public.notifications for select to authenticated using (audience = 'client' and client_id in (select public.my_client_ids()));
create policy own_reads on public.notification_reads for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- tim melihat gerbang strategi/feed klien yang ditugaskan (policy lama memakai my_task_client_ids; ini sama)
grant select, insert, update, delete on public.review_items, public.notifications, public.notification_reads to authenticated;
grant execute on function public.review_strategy(uuid,text,text), public.submit_feed(uuid), public.review_feed(uuid,text,text,jsonb), public.confirm_extra_revision(uuid), public.feed_status(uuid), public.client_rev_limit(uuid) to authenticated;
