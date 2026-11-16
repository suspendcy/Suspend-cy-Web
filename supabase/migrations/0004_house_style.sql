-- =====================================================================
-- 0004 — House Style Guide: dokumen gaya berversi (A–E) + galeri referensi (F) + draf kerja owner.
-- Tabel house_style (0001) tetap dipakai: setiap simpan = versi baru, versi lama tidak bisa diubah.
-- =====================================================================

-- 1. Metadata versi
alter table public.house_style
  add column if not exists title          text not null default 'House Style Suspend-cy',
  add column if not exists schema_version int  not null default 1;   -- versi lama = struktur bebas (v1)
alter table public.house_style alter column schema_version set default 2;

-- Struktur wajib dokumen agensi (bagian A–E). Gaya khusus klien boleh sebagian (menimpa bagian tertentu saja).
create or replace function public.house_style_check() returns trigger language plpgsql as $$
declare k text;
begin
  if jsonb_typeof(new.rules) <> 'object' then raise exception 'Isi house style harus berupa objek' using errcode = '22023'; end if;
  if pg_column_size(new.rules) > 300000 then raise exception 'Dokumen terlalu besar (maks ±300 KB)' using errcode = '22023'; end if;
  if new.client_id is null and new.schema_version >= 2 then
    foreach k in array array['identity','design','video','copy','checklist'] loop
      if jsonb_typeof(new.rules -> k) is distinct from 'object' then
        raise exception 'Bagian "%" belum ada di dokumen', k using errcode = '22023'; end if;
    end loop;
  end if;
  return new;
end $$;
create trigger house_style_chk before insert on public.house_style for each row execute function public.house_style_check();

-- Pulihkan versi lama = buat versi baru dengan isi yang sama (riwayat tetap utuh)
create or replace function public.house_style_restore(p_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare r house_style; v int;
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  select * into r from house_style where id = p_id;
  if r.id is null then raise exception 'Versi tidak ditemukan' using errcode = 'P0002'; end if;
  insert into house_style (client_id, version, rules, notes, title, schema_version)
  values (r.client_id, 0, r.rules, 'Dipulihkan dari versi ' || r.version, r.title, r.schema_version) returning version into v;
  return v;
end $$;

-- 2. Draf kerja (satu per cakupan: agensi atau klien). Disimpan otomatis dari editor, belum berlaku sampai diterbitkan.
create table public.house_style_drafts (
  scope       text primary key,                      -- 'agency' atau client_id
  client_id   uuid references public.clients(id) on delete cascade,
  base_id     uuid references public.house_style(id) on delete set null,   -- versi yang sedang diedit
  rules       jsonb not null,
  updated_by  uuid references auth.users(id) default auth.uid(),
  updated_at  timestamptz not null default now(),
  check (scope = 'agency' and client_id is null or scope = client_id::text)
);

-- 3. Galeri referensi (bagian F)
create table public.house_refs (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid references public.clients(id) on delete cascade,      -- null = referensi agensi
  slug         text unique,
  title        text not null check (length(title) between 2 and 120),
  kind         text not null check (kind in ('video','carousel','single','feed')),
  roles        text[] not null default '{}' check (roles <@ array['visual','hook','story','motion','layout']),
  line         text not null default 'umum' check (line in ('umum','fnb','fashion_beauty','decor','retail','academic')),
  mood         text[] not null default '{}',
  product      text,
  agents       text[] not null default '{}' check (agents <@ array['copy','design','video']),
  why          text not null check (length(why) >= 20),                 -- "kenapa ini bagus" wajib
  featured     boolean not null default false,
  sort         int not null default 0,
  storage_path text check (storage_path is null or storage_path ~ '^agency/refs/[A-Za-z0-9._-]+$' or storage_path ~ '^[0-9a-f-]{36}/reference/'),
  url          text check (url is null or url ~ '^https://'),
  source       text not null default 'eksternal' check (source in ('eksternal','suspendcy')),
  credit       text,
  stats        text,
  file_note    text,                                                    -- nama file asli di folder referensi
  created_by   uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index house_refs_scope on public.house_refs (coalesce(client_id,'00000000-0000-0000-0000-000000000000'::uuid), featured desc, sort);

-- Maksimal 10 referensi unggulan per cakupan (5–10 contoh terbaik)
create or replace function public.house_refs_guard() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.featured and (select count(*) from house_refs r where r.featured and r.id <> new.id
       and r.client_id is not distinct from new.client_id) >= 10 then
    raise exception 'Maksimal 10 referensi unggulan. Lepas salah satu dulu.' using errcode = '22023'; end if;
  return new;
end $$;
create trigger house_refs_guard before insert or update on public.house_refs for each row execute function public.house_refs_guard();

-- 4. RLS: owner kelola, tim membaca (untuk acuan kerja), klien tidak melihat dokumen internal.
do $$ declare t text; begin
  foreach t in array array['house_style_drafts','house_refs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;
create policy tim_refs on public.house_refs for select to authenticated
  using (public.my_role() = 'tim' and (client_id is null or client_id in (select public.my_task_client_ids())));
grant select, insert, update, delete on public.house_style_drafts, public.house_refs to authenticated;
revoke all on function public.house_style_restore(uuid) from public, anon;
grant execute on function public.house_style_restore(uuid) to authenticated;

-- 5. Storage: policy baca galeri untuk tim ada di 0002_storage.sql (agency/refs/…).
