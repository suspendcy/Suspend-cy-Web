-- =====================================================================
-- Suspend-cy Studio Ops · skema backend (Supabase / PostgreSQL)
-- Tiga area akses: OWNER (Riko & Jossie) · TIM · KLIEN, ditambah PUBLIK (anon)
-- Semua pembatasan dijaga Row Level Security (RLS) di database,
-- jadi tetap berlaku walau seseorang memanggil API langsung tanpa aplikasi.
--
-- Cara pakai: Supabase Dashboard → SQL Editor → tempel seluruh file → Run.
-- Lalu jadikan Riko & Jossie owner (lihat bagian paling bawah).
-- =====================================================================

-- ---------- 0. Profil & peran ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  role        text not null default 'klien' check (role in ('owner','tim','klien')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Fungsi bantu (security definer agar tidak memicu RLS berulang)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'owner', false)
$$;

-- ---------- 1. Klien ----------
-- Data umum klien (boleh dilihat tim yang ditugaskan & klien itu sendiri)
create table public.clients (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  service        text not null default 'smm',
  status         text not null default 'lead' check (status in ('lead','onboarding','active','paused','churn')),
  instagram      text,
  brand_kit      jsonb not null default '{}'::jsonb,   -- logo, warna, suara brand, pilar
  internal_no_fee boolean not null default false,      -- klien internal tanpa fee: tidak masuk Keuangan
  current_step   int not null default 0,               -- 0..15, alur 16 tahap Kitab Panduan
  created_at     timestamptz not null default now()
);
-- Data sensitif klien: hanya owner (dan klien itu sendiri)
create table public.client_private (
  client_id      uuid primary key references public.clients(id) on delete cascade,
  contract_value numeric(14,0) not null default 0,
  pic_name       text, pic_whatsapp text, pic_email text, -- email = tujuan file final
  notes          text
);
-- Akun klien (magic link) yang boleh membuka portal satu klien
create table public.client_users (
  user_id   uuid references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  primary key (user_id, client_id)
);
create or replace function public.my_client_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select client_id from public.client_users cu join public.profiles p on p.id = cu.user_id
  where cu.user_id = auth.uid() and p.active and p.role = 'klien'
$$;

-- ---------- 2. Tim & tugas ----------
create table public.team_members (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null, -- null = belum punya akun
  name       text not null,
  job_role   text not null,            -- gd, ve, cw, sms, pm, ...
  capacity   int not null default 8,
  status     text not null default 'available' check (status in ('available','busy','leave'))
);
create or replace function public.my_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select tm.id from public.team_members tm join public.profiles p on p.id = tm.profile_id
  where tm.profile_id = auth.uid() and p.active and p.role = 'tim'
$$;

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid references public.clients(id) on delete cascade,
  title       text not null,
  step        int, phase int,
  assignee    uuid references public.team_members(id) on delete set null,
  due         date,
  status      text not null default 'todo' check (status in ('todo','doing','qc','client','rev','done')),
  brief       text,
  review_note text,                     -- catatan revisi dari owner
  revisions   int not null default 0,
  created_at  timestamptz not null default now()
);
-- File hasil produksi: satu-satunya hal yang boleh DITULIS tim
create table public.task_files (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks(id) on delete cascade,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  name        text not null,
  storage_path text,                    -- path di Supabase Storage (bucket 'hasil')
  link        text,                     -- atau tautan Drive/WeTransfer
  state       text not null default 'submitted' check (state in ('submitted','accepted','revise')),
  created_at  timestamptz not null default now(),
  check (storage_path is not null or link is not null)
);

create table public.events (
  id        uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  task_id   uuid references public.tasks(id) on delete set null,
  date      date not null,
  title     text not null,
  kind      text not null check (kind in ('meeting','shoot','post','deadline','finance'))
);

-- ---------- 3. Konten feed & review klien ----------
create table public.feed_slots (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  idx         int not null check (idx between 0 and 14),
  type        text not null,
  caption     text not null default '',
  media       jsonb not null default '[]'::jsonb,
  publish_on  date,
  status      text not null default 'draft' check (status in ('draft','review','approved','revise')),
  client_note text,
  unique (client_id, idx)
);
-- Klien hanya boleh menyetujui / minta revisi lewat fungsi ini (bukan mengubah caption/media)
create or replace function public.review_slot(slot uuid, decision text, note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if decision not in ('approved','revise') then raise exception 'Keputusan tidak dikenal'; end if;
  update public.feed_slots s set status = decision, client_note = note
   where s.id = slot and s.status = 'review' and s.client_id in (select public.my_client_ids());
  if not found then raise exception 'Slot tidak ditemukan atau bukan milik Anda'; end if;
end $$;

create table public.requests (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients(id) on delete cascade,
  text       text not null,
  source     text not null default 'portal',
  status     text not null default 'baru' check (status in ('baru','proses','done')),
  due        date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- 4. Keuangan & strategi (OWNER saja; klien melihat invoice miliknya) ----------
create table public.transactions (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.clients(id) on delete set null,
  type       text not null check (type in ('in','out')),
  invoice_no text unique,
  description text not null,
  amount     numeric(14,0) not null check (amount >= 0),
  issued_on  date, due_on date not null,
  status     text not null default 'unpaid' check (status in ('unpaid','paid')),
  paid_on    date
);
create table public.plans (
  client_id uuid primary key references public.clients(id) on delete cascade,
  body      jsonb not null default '{}'::jsonb   -- strategi, roadmap, harga, KPI
);
create table public.settings (
  key   text primary key,                          -- 'agency' (rekening, NPWP, target KPI)
  value jsonb not null
);

-- ---------- 5. Publik: isi website, testimoni, pendaftaran ----------
create table public.site_content (
  key   text primary key,                          -- 'site' (paket, harga, portofolio, FAQ, kontak, SEO)
  value jsonb not null
);
create table public.testimonials (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.clients(id) on delete set null,
  name       text not null, role text,
  quote      text not null,
  consent    boolean not null default false,
  status     text not null default 'pending' check (status in ('pending','approved','hidden')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table public.leads (
  id          uuid primary key default gen_random_uuid(),
  ref         text unique not null,
  payload     jsonb not null,                      -- isi formulir 4 langkah
  status      text not null default 'submitted' check (status in ('submitted','imported','spam')),
  client_id   uuid references public.clients(id),
  created_at  timestamptz not null default now()
);

-- ---------- 6. Audit ----------
create table public.login_audit (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid(),
  role       text,
  user_agent text,
  at         timestamptz not null default now()
);
create table public.activity_log (
  id        bigint generated always as identity primary key,
  actor     uuid default auth.uid(),
  client_id uuid references public.clients(id) on delete set null,
  text      text not null,
  at        timestamptz not null default now()
);
-- Catat login lewat fungsi agar user_id & role tidak bisa dipalsukan
create or replace function public.record_login(agent text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.login_audit(user_id, role, user_agent) values (auth.uid(), public.my_role(), left(agent, 200))
$$;
-- Owner mengganti role/menonaktifkan user (dengan jejak di log)
create or replace function public.set_user_role(target uuid, new_role text, is_active boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Hanya owner yang bisa mengubah role'; end if;
  if target = auth.uid() and (new_role <> 'owner' or not is_active) then raise exception 'Owner tidak bisa menurunkan dirinya sendiri'; end if;
  update public.profiles set role = new_role, active = is_active where id = target;
  insert into public.activity_log(text) values ('Role diubah: ' || target || ' → ' || new_role || case when is_active then '' else ' (nonaktif)' end);
end $$;

-- Profil otomatis saat seseorang pertama kali login (magic link). Default: klien, belum terhubung ke proyek.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- =====================================================================
-- RLS: nyalakan di semua tabel, lalu buka seperlunya per peran
-- =====================================================================
alter table public.profiles       enable row level security;
alter table public.clients        enable row level security;
alter table public.client_private enable row level security;
alter table public.client_users   enable row level security;
alter table public.team_members   enable row level security;
alter table public.tasks          enable row level security;
alter table public.task_files     enable row level security;
alter table public.events         enable row level security;
alter table public.feed_slots     enable row level security;
alter table public.requests       enable row level security;
alter table public.transactions   enable row level security;
alter table public.plans          enable row level security;
alter table public.settings       enable row level security;
alter table public.site_content   enable row level security;
alter table public.testimonials   enable row level security;
alter table public.leads          enable row level security;
alter table public.login_audit    enable row level security;
alter table public.activity_log   enable row level security;

-- OWNER: akses penuh ke semua tabel
do $$ declare t text; begin
  foreach t in array array['profiles','clients','client_private','client_users','team_members','tasks','task_files','events',
    'feed_slots','requests','transactions','plans','settings','site_content','testimonials','leads','login_audit','activity_log']
  loop execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t); end loop;
end $$;

-- Semua user: membaca profilnya sendiri
create policy self_read on public.profiles for select to authenticated using (id = auth.uid());

-- TIM: hanya pekerjaan yang ditugaskan
create policy tim_tasks on public.tasks for select to authenticated
  using (assignee = public.my_member_id());
create policy tim_clients on public.clients for select to authenticated
  using (exists (select 1 from public.tasks t where t.client_id = clients.id and t.assignee = public.my_member_id()));
create policy tim_events on public.events for select to authenticated
  using (kind <> 'finance' and (
    exists (select 1 from public.tasks t where t.id = events.task_id and t.assignee = public.my_member_id())
    or exists (select 1 from public.tasks t where t.client_id = events.client_id and t.assignee = public.my_member_id() and t.status <> 'done')));
create policy tim_feed_read on public.feed_slots for select to authenticated
  using (exists (select 1 from public.tasks t where t.client_id = feed_slots.client_id and t.assignee = public.my_member_id()));
create policy tim_self_member on public.team_members for select to authenticated
  using (profile_id = auth.uid());
-- Tim MENULIS hanya file hasil produksi untuk tugasnya sendiri
create policy tim_files_read on public.task_files for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_files.task_id and t.assignee = public.my_member_id()));
create policy tim_files_add on public.task_files for insert to authenticated
  with check (uploaded_by = auth.uid() and state = 'submitted'
    and exists (select 1 from public.tasks t where t.id = task_files.task_id and t.assignee = public.my_member_id() and t.status <> 'done'));
create policy tim_files_edit on public.task_files for update to authenticated
  using (uploaded_by = auth.uid() and state <> 'accepted')
  with check (uploaded_by = auth.uid() and state = 'submitted');
create policy tim_files_del on public.task_files for delete to authenticated
  using (uploaded_by = auth.uid() and state <> 'accepted');
-- Mengunggah file = tugas otomatis pindah ke "Review internal" (tim tidak mengubah tugas langsung)
create or replace function public.on_task_file() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.tasks set status = 'qc' where id = new.task_id and status in ('todo','doing','rev');
  return new;
end $$;
create trigger task_file_submitted after insert on public.task_files for each row execute function public.on_task_file();

-- KLIEN: hanya proyeknya sendiri
create policy klien_clients on public.clients for select to authenticated
  using (id in (select public.my_client_ids()));
create policy klien_private on public.client_private for select to authenticated
  using (client_id in (select public.my_client_ids()));
create policy klien_feed on public.feed_slots for select to authenticated
  using (client_id in (select public.my_client_ids()) and status <> 'draft');
create policy klien_events on public.events for select to authenticated
  using (client_id in (select public.my_client_ids()) and kind in ('meeting','shoot','post'));
create policy klien_invoices on public.transactions for select to authenticated
  using (type = 'in' and client_id in (select public.my_client_ids()));
create policy klien_requests_read on public.requests for select to authenticated
  using (client_id in (select public.my_client_ids()));
create policy klien_requests_add on public.requests for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and status = 'baru' and created_by = auth.uid());
create policy klien_testi_read on public.testimonials for select to authenticated
  using (client_id in (select public.my_client_ids()));
create policy klien_testi_add on public.testimonials for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and status = 'pending' and created_by = auth.uid());

-- PUBLIK (tanpa login): isi website, testimoni yang disetujui, kirim formulir pendaftaran
create policy publik_site on public.site_content for select to anon, authenticated using (key = 'site');
create policy publik_testi on public.testimonials for select to anon, authenticated using (status = 'approved' and consent);
create policy publik_lead on public.leads for insert to anon, authenticated with check (status = 'submitted' and client_id is null);

-- Fungsi bantu hanya boleh dipanggil user yang login
revoke execute on function public.review_slot(uuid,text,text), public.record_login(text), public.set_user_role(uuid,text,boolean) from public, anon;
grant  execute on function public.review_slot(uuid,text,text), public.record_login(text), public.set_user_role(uuid,text,boolean) to authenticated;

-- Akses tabel dasar (RLS tetap menyaring baris)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.site_content, public.testimonials to anon;
grant insert on public.leads to anon;

-- Laporan keuangan tanpa klien internal tanpa fee
create view public.finance_report with (security_invoker = true) as
  select t.* from public.transactions t left join public.clients c on c.id = t.client_id
  where c.id is null or not c.internal_no_fee;

-- =====================================================================
-- Setelah Riko & Jossie login pertama kali lewat magic link, jalankan:
--   update public.profiles set role = 'owner' where email in ('email-riko@…', 'email-jossie@…');
-- Anggota tim: buat baris team_members, lalu
--   update public.profiles set role = 'tim' where email = '…';
--   update public.team_members set profile_id = (select id from public.profiles where email = '…') where name = '…';
-- Klien: insert ke client_users (user_id, client_id) setelah mereka login pertama kali.
-- =====================================================================
