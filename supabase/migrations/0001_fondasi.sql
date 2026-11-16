-- =====================================================================
-- Suspend-cy Studio Ops · TAHAP 1 FONDASI
-- Migration 0001: auth & role, data inti, pendaftaran, brand kit, aset, kalender konten,
-- tugas, review gate, invoice & pembayaran, testimoni, house style (berversi),
-- creative spec, log AI, orchestrator job (event → job, retry, log).
-- Semua pembatasan akses ada di Row Level Security (RLS).
-- Jalankan: supabase db push   (atau tempel di SQL Editor).
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. PROFIL & PERAN
-- ---------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text not null default '',
  role       text not null default 'klien' check (role in ('owner','tim','klien')),
  job_role   text,                                   -- untuk tim: gd, ve, pm, …
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create or replace function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and active $$;
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = 'owner', false) $$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() in ('owner','tim'), false) $$;

-- akun baru (magic link) otomatis punya profil "klien"; owner mengubah peran lewat set_user_role()
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  -- klien yang mendaftar dengan email yang sama otomatis terhubung ke proyeknya
  insert into client_members(user_id, client_id)
    select new.id, c.client_id from client_contacts c where lower(c.email) = lower(new.email) on conflict do nothing;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. LAYANAN & PAKET (termasuk layanan satuan: editor video saja, desain saja, …)
-- ---------------------------------------------------------------------
create table public.services (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  kind        text not null check (kind in ('paket','satuan')),
  name        text not null,
  category    text not null,                         -- Media Sosial, Branding, Video, …
  description text not null default '',
  includes    jsonb not null default '[]',
  price       numeric(14,0) check (price >= 0),      -- null = "Hubungi untuk penawaran"
  unit        text not null default '/proyek',
  billing     text not null default 'proyek' check (billing in ('proyek','bulanan','satuan')),
  rev_limit   int not null default 2 check (rev_limit between 0 and 20),
  needs_brief boolean not null default true,         -- layanan satuan bisa tanpa pitching (kirim footage)
  visible     boolean not null default true,
  sort        int not null default 0
);

-- ---------------------------------------------------------------------
-- 2. KLIEN
-- ---------------------------------------------------------------------
create table public.clients (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,                     -- nama brand
  business_type   text,
  instagram       text,
  status          text not null default 'lead' check (status in ('lead','onboarding','active','paused','done','churn')),
  stage           int not null default 0,            -- 0..15 alur Kitab Panduan
  intake_path     text check (intake_path in ('offline','online','footage')),
  internal_no_fee boolean not null default false,    -- klien internal: tidak masuk keuangan
  rev_limit       int check (rev_limit between 0 and 20),
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id)
);
create table public.client_contacts (                -- data PIC (privat: owner + klien sendiri)
  client_id  uuid primary key references public.clients(id) on delete cascade,
  pic_name   text not null,
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),   -- tujuan file final
  whatsapp   text not null,
  instagram  text
);
create table public.client_members (                 -- akun login klien → proyek
  user_id   uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  primary key (user_id, client_id)
);
create table public.client_services (
  client_id  uuid not null references public.clients(id) on delete cascade,
  service_id text not null references public.services(id),
  qty        int not null default 1 check (qty > 0),
  price      numeric(14,0),                          -- harga sepakat (null = ikut services.price)
  primary key (client_id, service_id)
);
-- trigger handle_new_user membutuhkan client_contacts & client_members, jadi dibuat setelahnya
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.my_client_ids() returns setof uuid language sql stable security definer set search_path = public as
$$ select m.client_id from client_members m join profiles p on p.id = m.user_id where m.user_id = auth.uid() and p.active $$;

-- ---------------------------------------------------------------------
-- 3. PENDAFTARAN (publik → lead)
-- ---------------------------------------------------------------------
create table public.registrations (
  id           uuid primary key default gen_random_uuid(),
  ref          text unique not null default 'SPC-' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text),1,4)),
  payload      jsonb not null,                       -- isi formulir lengkap
  status       text not null default 'submitted' check (status in ('submitted','verified','imported','spam')),
  verify_hash  text,                                 -- kode verifikasi (dummy provider), disimpan ter-hash
  verify_until timestamptz,
  verified_at  timestamptz,
  client_id    uuid references public.clients(id),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. ASET & BRAND KIT
-- ---------------------------------------------------------------------
create table public.assets (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid references public.clients(id) on delete cascade,   -- null = aset agensi
  kind         text not null check (kind in ('logo','icon','reference','footage','design','final','proof','other')),
  storage_path text,                                 -- bucket 'assets' (privat)
  url          text check (url is null or url ~ '^https://'),            -- atau tautan (Drive, YouTube, …)
  label        text,
  mime         text,
  size_bytes   bigint,
  uploaded_by  uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  check (storage_path is not null or url is not null)
);
create table public.brand_profiles (
  client_id     uuid primary key references public.clients(id) on delete cascade,
  logo_mode     text not null default 'text' check (logo_mode in ('file','text')),
  logo_asset_id uuid references public.assets(id) on delete set null,
  wordmark      text,
  icon_asset_id uuid references public.assets(id) on delete set null,
  palette       jsonb not null default '{}',         -- {primary, secondary, accent, light, dark}
  grading       jsonb not null default '{}',         -- {preset, warmth, contrast, saturation}
  typography    jsonb not null default '{}',         -- {preset, heading, body, note}
  voice         text,
  skipped       text[] not null default '{}',        -- langkah wizard yang dilewati
  completeness  int not null default 0 check (completeness between 0 and 100),
  updated_by    uuid references auth.users(id),
  updated_at    timestamptz not null default now()
);
create or replace function public.brand_completeness() returns trigger language plpgsql as $$
begin
  new.completeness := (case when new.logo_asset_id is not null or coalesce(new.wordmark,'') <> '' then 25 else 0 end)
    + (case when new.palette ? 'primary' then 25 else 0 end)
    + (case when new.grading ? 'preset' then 15 else 0 end)
    + (case when new.typography ? 'preset' then 15 else 0 end)
    + (case when exists (select 1 from assets a where a.client_id = new.client_id and a.kind = 'reference') then 20 else 0 end);
  new.updated_at := now(); new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.palette ? 'primary' and not (new.palette->>'primary' ~ '^#[0-9A-Fa-f]{6}$') then raise exception 'Warna primer harus format #RRGGBB'; end if;
  return new;
end $$;
create trigger brand_profiles_calc before insert or update on public.brand_profiles for each row execute function public.brand_completeness();

-- ---------------------------------------------------------------------
-- 5. HOUSE STYLE (berversi) & CREATIVE SPEC
-- ---------------------------------------------------------------------
create table public.house_style (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.clients(id) on delete cascade,   -- null = gaya agensi
  version    int not null,
  rules      jsonb not null,                         -- tone, larangan, aturan layout, hashtag, CTA, …
  notes      text,
  is_active  boolean not null default true,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index house_style_ver on public.house_style (coalesce(client_id,'00000000-0000-0000-0000-000000000000'::uuid), version);
create unique index house_style_one_active on public.house_style (coalesce(client_id,'00000000-0000-0000-0000-000000000000'::uuid)) where is_active;
-- versi baru: nomor otomatis, versi lama dinonaktifkan; isi versi lama tidak boleh diubah (riwayat utuh)
create or replace function public.house_style_version() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce(max(version),0)+1 into new.version from house_style where client_id is not distinct from new.client_id;
  update house_style set is_active = false where client_id is not distinct from new.client_id and is_active;
  new.is_active := true; return new;
end $$;
create trigger house_style_ins before insert on public.house_style for each row execute function public.house_style_version();
create or replace function public.house_style_immutable() returns trigger language plpgsql as $$
begin
  if new.rules is distinct from old.rules or new.version <> old.version or new.client_id is distinct from old.client_id then
    raise exception 'House style berversi: buat versi baru, jangan ubah versi lama'; end if;
  return new;
end $$;
create trigger house_style_upd before update on public.house_style for each row execute function public.house_style_immutable();

create table public.content_calendar (               -- slot konten
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  position    int not null default 0,                -- urutan grid feed
  publish_at  timestamptz,
  platform    text not null default 'instagram',
  format      text not null check (format in ('feed','carousel','reels','story','ads','video','design','mockup')),
  pillar      text,
  title       text,
  caption     text,
  asset_ids   uuid[] not null default '{}',
  status      text not null default 'draft' check (status in ('draft','ready','review','revise','approved','scheduled','published')),
  created_at  timestamptz not null default now()
);
create table public.creative_specs (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.clients(id) on delete cascade,
  slot_id        uuid references public.content_calendar(id) on delete cascade,
  house_style_id uuid references public.house_style(id),           -- versi gaya yang dipakai (jejak)
  format         text not null,
  aspect         text check (aspect in ('1:1','4:5','9:16','16:9','3:4')),
  duration_s     int check (duration_s between 1 and 3600),
  copy_brief     text,
  visual_brief   text,
  references_ids uuid[] not null default '{}',
  status         text not null default 'draft' check (status in ('draft','ready','approved')),
  created_by     uuid references auth.users(id) default auth.uid(),
  created_at     timestamptz not null default now()
);
alter table public.content_calendar add column spec_id uuid references public.creative_specs(id) on delete set null;

-- ---------------------------------------------------------------------
-- 6. TUGAS & REVIEW GATE
-- ---------------------------------------------------------------------
create table public.tasks (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.clients(id) on delete cascade,
  title      text not null,
  step       int check (step between 0 and 15),
  role       text,
  assignee   uuid references public.profiles(id) on delete set null,
  status     text not null default 'todo' check (status in ('todo','doing','qc','client','rev','done')),
  due        date,
  brief      text,
  slot_id    uuid references public.content_calendar(id) on delete set null,
  auto       boolean not null default false,
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create table public.review_gates (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  target_type text not null check (target_type in ('slot','spec','asset','stage','mockup')),
  target_id   uuid not null,
  gate        text not null check (gate in ('internal_qc','client_review','final')),
  status      text not null default 'pending' check (status in ('pending','approved','changes_requested')),
  round       int not null default 1,
  round_limit int not null default 2,
  note        text,
  decided_by  uuid references auth.users(id),
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index review_gate_open on public.review_gates (target_type, target_id, gate) where status = 'pending';

-- ---------------------------------------------------------------------
-- 7. INVOICE & PEMBAYARAN
-- ---------------------------------------------------------------------
create table public.invoices (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients(id) on delete cascade,
  number     text unique,                            -- terbit saat status issued
  title      text not null,
  items      jsonb not null default '[]',            -- [{name, desc, qty, price}]
  subtotal   numeric(14,0) not null default 0 check (subtotal >= 0),
  tax_mode   text not null default 'none' check (tax_mode in ('none','excl','incl')),
  ppn        numeric(14,0) not null default 0,
  pph23      numeric(14,0) not null default 0,
  total      numeric(14,0) not null default 0,
  status     text not null default 'draft' check (status in ('draft','scheduled','issued','paid','void')),
  trigger    text,                                   -- terbit otomatis saat event ini (mis. stage.6.done)
  issued_on  date, due_on date, paid_at timestamptz,
  created_at timestamptz not null default now()
);
create or replace function public.invoice_totals() returns trigger language plpgsql as $$
begin
  new.subtotal := coalesce((select sum((i->>'qty')::numeric * (i->>'price')::numeric) from jsonb_array_elements(new.items) i), 0);
  new.ppn := case new.tax_mode when 'excl' then round(new.subtotal * 0.11) when 'incl' then new.subtotal - round(new.subtotal / 1.11) else 0 end;
  new.total := case new.tax_mode when 'excl' then new.subtotal + new.ppn else new.subtotal end;
  if exists (select 1 from clients where id = new.client_id and internal_no_fee) then raise exception 'Klien internal tanpa fee tidak ditagih'; end if;
  return new;
end $$;
create trigger invoices_calc before insert or update of items, tax_mode on public.invoices for each row execute function public.invoice_totals();
create or replace function public.next_invoice_no() returns text language plpgsql security definer set search_path = public as $$
declare ym text := to_char(now() at time zone 'Asia/Jakarta','YYYY/MM'); n int;
begin
  perform pg_advisory_xact_lock(hashtext('invoice_no'));
  select coalesce(max(split_part(number,'/',-1)::int),0)+1 into n from invoices where number like 'INV/SPC/'||ym||'/%';
  return 'INV/SPC/'||ym||'/'||lpad(n::text,4,'0');
end $$;
create or replace function public.invoice_issue() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'issued' and old.status is distinct from 'issued' and new.number is null then
    new.number := public.next_invoice_no(); new.issued_on := current_date; new.due_on := coalesce(new.due_on, current_date + 7);
  end if;
  return new;
end $$;
create trigger invoices_issue before update of status on public.invoices for each row execute function public.invoice_issue();

create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices(id) on delete cascade,
  provider     text not null default 'manual' check (provider in ('manual','dummy','xendit','midtrans','tripay')),
  provider_ref text,
  amount       numeric(14,0) not null check (amount > 0),
  method       text,                                 -- qris, va_bca, transfer, …
  status       text not null default 'pending' check (status in ('pending','paid','failed','expired')),
  checkout_url text,
  raw          jsonb,                                -- payload webhook terakhir (audit)
  paid_at      timestamptz,
  created_by   uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  unique (provider, provider_ref)
);

-- ---------------------------------------------------------------------
-- 8. TESTIMONI
-- ---------------------------------------------------------------------
create table public.testimonials (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid references public.clients(id) on delete set null,
  name         text not null,
  role         text,
  quote        text not null check (length(quote) between 10 and 600),
  rating       int check (rating between 1 and 5),
  consent_mode text not null default 'named' check (consent_mode in ('named','anon','private')),
  status       text not null default 'pending' check (status in ('pending','approved','hidden')),
  created_by   uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 9. LOG AI (input/output/biaya per panggilan) — belum ada logika AI di tahap ini
-- ---------------------------------------------------------------------
create table public.ai_runs (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid,                                -- diisi saat dipanggil dari orchestrator
  client_id     uuid references public.clients(id) on delete set null,
  purpose       text not null,                       -- caption, frame, script, …
  provider      text not null default 'anthropic',
  model         text not null,
  input         jsonb not null,
  output        jsonb,
  input_tokens  int not null default 0,
  output_tokens int not null default 0,
  cost_usd      numeric(12,6) not null default 0,
  latency_ms    int,
  status        text not null default 'ok' check (status in ('ok','error')),
  error         text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 10. ORCHESTRATOR: event → job (retry + log)
-- ---------------------------------------------------------------------
create table public.events (
  id         bigint generated always as identity primary key,
  type       text not null,                          -- registration.submitted, task.done, stage.completed, invoice.paid, …
  client_id  uuid references public.clients(id) on delete set null,
  payload    jsonb not null default '{}',
  actor      uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table public.job_routes (                     -- konfigurasi: event apa memicu job apa
  event_type text not null,
  job_type   text not null,
  delay_s    int not null default 0,
  max_attempts int not null default 5,
  enabled    boolean not null default true,
  primary key (event_type, job_type)
);
create table public.jobs (
  id           uuid primary key default gen_random_uuid(),
  type         text not null,
  event_id     bigint references public.events(id) on delete set null,
  client_id    uuid references public.clients(id) on delete set null,
  payload      jsonb not null default '{}',
  status       text not null default 'queued' check (status in ('queued','running','done','failed','dead','cancelled')),
  attempts     int not null default 0,
  max_attempts int not null default 5,
  run_after    timestamptz not null default now(),
  locked_by    text, locked_at timestamptz,
  last_error   text,
  result       jsonb,
  idem_key     text unique,                          -- cegah job ganda untuk event yang sama
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index jobs_ready on public.jobs (run_after) where status in ('queued','failed');
create table public.job_logs (
  id      bigint generated always as identity primary key,
  job_id  uuid not null references public.jobs(id) on delete cascade,
  at      timestamptz not null default now(),
  level   text not null default 'info' check (level in ('info','warn','error')),
  message text not null,
  data    jsonb
);

-- catat event + jadwalkan job sesuai job_routes (idempoten per event & jenis job)
create or replace function public.emit_event(p_type text, p_client uuid, p_payload jsonb default '{}') returns bigint
language plpgsql security definer set search_path = public as $$
declare eid bigint; r record;
begin
  insert into events(type, client_id, payload) values (p_type, p_client, coalesce(p_payload,'{}')) returning id into eid;
  for r in select * from job_routes where event_type = p_type and enabled loop
    insert into jobs(type, event_id, client_id, payload, max_attempts, run_after, idem_key)
    values (r.job_type, eid, p_client, coalesce(p_payload,'{}') || jsonb_build_object('event', p_type), r.max_attempts, now() + make_interval(secs => r.delay_s), eid || ':' || r.job_type)
    on conflict (idem_key) do nothing;
  end loop;
  return eid;
end $$;
-- worker mengambil job siap jalan (aman dijalankan paralel: SKIP LOCKED)
create or replace function public.claim_jobs(p_worker text, p_limit int default 10) returns setof public.jobs
language plpgsql security definer set search_path = public as $$
begin
  -- job "running" yang macet > 10 menit dianggap gagal (worker mati)
  update jobs set status = 'failed', last_error = 'timeout: worker tidak melapor', locked_by = null, updated_at = now()
   where status = 'running' and locked_at < now() - interval '10 minutes';
  return query
  update jobs j set status = 'running', attempts = j.attempts + 1, locked_by = p_worker, locked_at = now(), updated_at = now()
   where j.id in (select id from jobs where status in ('queued','failed') and run_after <= now() and attempts < max_attempts
                  order by run_after limit p_limit for update skip locked)
  returning j.*;
end $$;
create or replace function public.complete_job(p_id uuid, p_result jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jobs set status = 'done', result = p_result, locked_by = null, updated_at = now() where id = p_id;
  insert into job_logs(job_id, message, data) values (p_id, 'selesai', p_result);
end $$;
-- gagal → coba lagi dengan jeda bertambah (30 dtk, 2 mnt, 8 mnt, …); habis jatah → dead
create or replace function public.fail_job(p_id uuid, p_error text) returns void
language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  select * into j from jobs where id = p_id for update;
  if j.attempts >= j.max_attempts then
    update jobs set status = 'dead', last_error = p_error, locked_by = null, updated_at = now() where id = p_id;
    insert into job_logs(job_id, level, message) values (p_id, 'error', 'gagal permanen setelah ' || j.attempts || ' percobaan: ' || p_error);
  else
    update jobs set status = 'failed', last_error = p_error, locked_by = null, updated_at = now(),
      run_after = now() + make_interval(secs => (30 * power(4, j.attempts - 1))::int) where id = p_id;
    insert into job_logs(job_id, level, message) values (p_id, 'warn', 'percobaan ' || j.attempts || ' gagal, dicoba lagi: ' || p_error);
  end if;
end $$;
create or replace function public.retry_job(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  update jobs set status = 'queued', attempts = 0, run_after = now(), last_error = null where id = p_id and status in ('dead','failed','cancelled');
  insert into job_logs(job_id, message) values (p_id, 'dijalankan ulang manual oleh owner');
end $$;

-- pemicu event dari perubahan data
create or replace function public.on_registration() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public.emit_event('registration.submitted', null, jsonb_build_object('registration_id', new.id, 'ref', new.ref));
  elsif new.status = 'verified' and old.status = 'submitted' then perform public.emit_event('registration.verified', null, jsonb_build_object('registration_id', new.id, 'ref', new.ref));
  end if;
  return new;
end $$;
create trigger registrations_events after insert or update of status on public.registrations for each row execute function public.on_registration();

create or replace function public.on_task_done() returns trigger language plpgsql security definer set search_path = public as $$
declare open_in_step int;
begin
  if new.status = 'done' and old.status <> 'done' then
    new.done_at := now();
    perform public.emit_event('task.done', new.client_id, jsonb_build_object('task_id', new.id, 'step', new.step));
    if new.step is not null then
      select count(*) into open_in_step from tasks where client_id = new.client_id and step = new.step and status <> 'done' and id <> new.id;
      if open_in_step = 0 then
        update clients set stage = greatest(stage, new.step + 1) where id = new.client_id;
        perform public.emit_event('stage.completed', new.client_id, jsonb_build_object('step', new.step));
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger tasks_done before update of status on public.tasks for each row execute function public.on_task_done();

create or replace function public.on_invoice_paid() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status <> 'paid' then
    new.paid_at := now();
    perform public.emit_event('invoice.paid', new.client_id, jsonb_build_object('invoice_id', new.id, 'number', new.number));
  end if;
  return new;
end $$;
create trigger invoices_paid before update of status on public.invoices for each row execute function public.on_invoice_paid();

create or replace function public.on_payment_paid() returns trigger language plpgsql security definer set search_path = public as $$
declare paid numeric; tot numeric;
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status <> 'paid') then
    select coalesce(sum(amount),0) into paid from payments where invoice_id = new.invoice_id and status = 'paid';
    select total into tot from invoices where id = new.invoice_id;
    if paid >= tot then update invoices set status = 'paid' where id = new.invoice_id and status = 'issued'; end if;
  end if;
  return new;
end $$;
create trigger payments_paid after insert or update of status on public.payments for each row execute function public.on_payment_paid();

create or replace function public.on_brand_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.emit_event('brand_kit.updated', new.client_id, jsonb_build_object('completeness', new.completeness));
  return new;
end $$;
create trigger brand_profiles_event after insert or update on public.brand_profiles for each row execute function public.on_brand_update();

-- ---------------------------------------------------------------------
-- 11. RPC PUBLIK: kirim pendaftaran (anon boleh, tervalidasi di database)
-- ---------------------------------------------------------------------
create or replace function public.submit_registration(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registrations; svc text[];
begin
  if coalesce(length(trim(p->>'pic_name')),0) < 2 then raise exception 'Nama PIC wajib diisi' using errcode = '22023'; end if;
  if coalesce(length(trim(p->>'brand')),0) < 2 then raise exception 'Nama brand wajib diisi' using errcode = '22023'; end if;
  if not coalesce(p->>'email','') ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email tidak valid' using errcode = '22023'; end if;
  if regexp_replace(coalesce(p->>'whatsapp',''),'\D','','g') !~ '^(62|0)8\d{7,12}$' then raise exception 'Nomor WhatsApp tidak valid' using errcode = '22023'; end if;
  if coalesce(p->>'intake_path','') not in ('offline','online','footage') then raise exception 'Pilih jalur pitching atau kirim footage' using errcode = '22023'; end if;
  select array_agg(x) into svc from jsonb_array_elements_text(coalesce(p->'services','[]')) x;
  if svc is null or not exists (select 1 from services where id = any(svc) and visible) then raise exception 'Pilih minimal satu paket atau layanan' using errcode = '22023'; end if;
  if p->>'intake_path' = 'footage' and exists (select 1 from services where id = any(svc) and kind = 'paket') then
    raise exception 'Jalur kirim footage hanya untuk layanan satuan' using errcode = '22023'; end if;
  -- anti-spam sederhana: maks 3 pendaftaran per email per hari
  if (select count(*) from registrations where lower(payload->>'email') = lower(p->>'email') and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Terlalu banyak pendaftaran dari email ini hari ini' using errcode = '54000'; end if;
  insert into registrations(payload) values (p) returning * into r;
  return jsonb_build_object('ref', r.ref, 'id', r.id);
end $$;

-- owner mengubah pendaftaran menjadi klien (lead) — dipanggil job "import_registration"
create or replace function public.import_registration(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare r registrations; cid uuid; s text;
begin
  select * into r from registrations where id = p_id for update;
  if r.client_id is not null then return r.client_id; end if;
  insert into clients(name, business_type, instagram, status, intake_path)
  values (r.payload->>'brand', r.payload->>'business_type', r.payload->>'instagram', 'lead', r.payload->>'intake_path') returning id into cid;
  insert into client_contacts(client_id, pic_name, email, whatsapp, instagram)
  values (cid, r.payload->>'pic_name', r.payload->>'email', r.payload->>'whatsapp', r.payload->>'instagram');
  for s in select jsonb_array_elements_text(coalesce(r.payload->'services','[]')) loop
    insert into client_services(client_id, service_id) select cid, s where exists (select 1 from services where id = s) on conflict do nothing;
  end loop;
  insert into brand_profiles(client_id, wordmark) values (cid, upper(r.payload->>'brand'));
  -- akun klien yang sudah ada dengan email yang sama langsung terhubung
  insert into client_members(user_id, client_id) select u.id, cid from auth.users u where lower(u.email) = lower(r.payload->>'email') on conflict do nothing;
  update registrations set status = 'imported', client_id = cid where id = p_id;
  perform public.emit_event('client.created', cid, jsonb_build_object('registration_id', p_id, 'intake_path', r.payload->>'intake_path'));
  return cid;
end $$;

-- owner: kelola peran pengguna
create or replace function public.set_user_role(target uuid, new_role text, is_active boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  if target = auth.uid() and (new_role <> 'owner' or not is_active) then raise exception 'Tidak bisa menurunkan akses sendiri'; end if;
  update profiles set role = new_role, active = is_active where id = target;
end $$;

-- klien memutuskan review gate miliknya
create or replace function public.decide_gate(p_gate uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare g review_gates;
begin
  select * into g from review_gates where id = p_gate for update;
  if not found or g.status <> 'pending' then raise exception 'Review tidak ditemukan atau sudah diputuskan'; end if;
  if not (public.is_owner() or (g.gate in ('client_review','final') and g.client_id in (select public.my_client_ids()))
          or (g.gate = 'internal_qc' and public.is_staff())) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if p_decision not in ('approved','changes_requested') then raise exception 'Keputusan tidak dikenal'; end if;
  if p_decision = 'changes_requested' and coalesce(trim(p_note),'') = '' then raise exception 'Tulis catatan revisinya'; end if;
  update review_gates set status = p_decision, note = p_note, decided_by = auth.uid(), decided_at = now() where id = p_gate;
  perform public.emit_event('review.' || p_decision, g.client_id, jsonb_build_object('gate_id', g.id, 'target_type', g.target_type, 'target_id', g.target_id, 'round', g.round, 'note', p_note));
end $$;

-- status progres untuk portal klien (tanpa detail internal)
create or replace view public.client_progress with (security_invoker = true) as
  select c.id as client_id, c.name, c.status, c.stage, c.intake_path,
         (select count(*) from tasks t where t.client_id = c.id) as tasks_total,
         (select count(*) from tasks t where t.client_id = c.id and t.status = 'done') as tasks_done,
         (select count(*) from review_gates g where g.client_id = c.id and g.status = 'pending' and g.gate in ('client_review','final')) as waiting_you,
         (select bp.completeness from brand_profiles bp where bp.client_id = c.id) as brand_completeness
  from clients c;

-- ---------------------------------------------------------------------
-- 12. RLS
-- ---------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['profiles','services','clients','client_contacts','client_members','client_services','registrations','assets','brand_profiles',
    'house_style','content_calendar','creative_specs','tasks','review_gates','invoices','payments','testimonials','ai_runs','events','job_routes','jobs','job_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

-- semua pengguna: profil sendiri
create policy self_read on public.profiles for select to authenticated using (id = auth.uid());
-- publik: katalog layanan & testimoni yang disetujui
create policy publik_services on public.services for select to anon, authenticated using (visible);
create policy publik_testi on public.testimonials for select to anon, authenticated using (status = 'approved' and consent_mode <> 'private');

-- TIM: hanya klien yang tugasnya ditugaskan ke dia; tidak ada akses invoice/pembayaran/AI log/kontak
create or replace function public.my_task_client_ids() returns setof uuid language sql stable security definer set search_path = public as
$$ select distinct client_id from tasks where assignee = auth.uid() and client_id is not null $$;
create policy tim_tasks on public.tasks for select to authenticated using (public.my_role() = 'tim' and assignee = auth.uid());
create policy tim_tasks_status on public.tasks for update to authenticated using (public.my_role() = 'tim' and assignee = auth.uid())
  with check (public.my_role() = 'tim' and assignee = auth.uid());
create policy tim_clients on public.clients for select to authenticated using (public.my_role() = 'tim' and id in (select public.my_task_client_ids()));
create policy tim_brand on public.brand_profiles for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_assets on public.assets for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_assets_add on public.assets for insert to authenticated with check (public.my_role() = 'tim' and kind in ('design','final','footage','other') and client_id in (select public.my_task_client_ids()) and uploaded_by = auth.uid());
create policy tim_calendar on public.content_calendar for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_specs on public.creative_specs for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_style on public.house_style for select to authenticated using (public.my_role() = 'tim' and (client_id is null or client_id in (select public.my_task_client_ids())));
create policy tim_gates on public.review_gates for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));

-- KLIEN: hanya proyek miliknya
create policy klien_clients on public.clients for select to authenticated using (id in (select public.my_client_ids()));
create policy klien_contacts on public.client_contacts for select to authenticated using (client_id in (select public.my_client_ids()));
create policy klien_members on public.client_members for select to authenticated using (user_id = auth.uid());
create policy klien_services on public.client_services for select to authenticated using (client_id in (select public.my_client_ids()));
create policy klien_brand_r on public.brand_profiles for select to authenticated using (client_id in (select public.my_client_ids()));
create policy klien_brand_u on public.brand_profiles for update to authenticated using (client_id in (select public.my_client_ids())) with check (client_id in (select public.my_client_ids()));
create policy klien_assets_r on public.assets for select to authenticated using (client_id in (select public.my_client_ids()) and kind <> 'final');
create policy klien_assets_add on public.assets for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and kind in ('logo','icon','reference','footage','proof') and uploaded_by = auth.uid());
create policy klien_assets_del on public.assets for delete to authenticated
  using (client_id in (select public.my_client_ids()) and uploaded_by = auth.uid() and kind in ('logo','icon','reference','footage'));
create policy klien_calendar on public.content_calendar for select to authenticated using (client_id in (select public.my_client_ids()) and status not in ('draft','ready'));
create policy klien_tasks on public.tasks for select to authenticated using (client_id in (select public.my_client_ids()));   -- progres, tanpa catatan internal di UI
create policy klien_gates on public.review_gates for select to authenticated using (client_id in (select public.my_client_ids()) and gate <> 'internal_qc');
create policy klien_invoices on public.invoices for select to authenticated using (client_id in (select public.my_client_ids()) and status in ('issued','paid'));
create policy klien_payments on public.payments for select to authenticated using (exists (select 1 from invoices i where i.id = invoice_id and i.client_id in (select public.my_client_ids())));
create policy klien_testi_r on public.testimonials for select to authenticated using (client_id in (select public.my_client_ids()));
create policy klien_testi_add on public.testimonials for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and status = 'pending' and created_by = auth.uid());
-- ai_runs, events, jobs, job_logs, job_routes, registrations: hanya owner (dan service role untuk worker)

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.services, public.testimonials to anon;
revoke all on function public.emit_event(text,uuid,jsonb), public.claim_jobs(text,int), public.complete_job(uuid,jsonb), public.fail_job(uuid,text), public.import_registration(uuid) from public, anon, authenticated;
grant execute on function public.submit_registration(jsonb) to anon, authenticated;
grant execute on function public.set_user_role(uuid,text,boolean), public.decide_gate(uuid,text,text), public.retry_job(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 13. STORAGE → lihat 0002_storage.sql (bucket privat "assets" + policy per peran)
-- ---------------------------------------------------------------------
