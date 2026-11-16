-- =====================================================================
-- 0005 — Tahap 3: Agent Intake + Style Resolver
--  • brand_intake   : hasil Intake = brand_profile JSON (tone, audiens, pilar, kompetitor, produk, klaim) + suntingan manual
--  • creative_specs : ditambah Creative Spec PER KLIEN (kind='client'), berversi, bobot klien:Suspend-cy, suntingan manual
--  • ig_connections : token Instagram Graph API (hanya server/service role yang bisa membaca)
--  • ig_snapshots   : ringkasan profil + postingan IG terakhir untuk Intake (owner/tim)
-- Agent hilir HANYA membaca creative_specs (kind='client', aktif), bukan brand kit mentah.
-- =====================================================================

-- 1. Bobot gaya per klien (porsi identitas klien; sisanya signature Suspend-cy). Default 70:30.
alter table public.clients add column if not exists style_weight int not null default 70 check (style_weight between 50 and 90);

-- 2. Screenshot media sosial dari klien (alternatif tanpa Instagram API)
alter table public.assets drop constraint if exists assets_kind_check;
alter table public.assets add constraint assets_kind_check check (kind in ('logo','icon','reference','footage','design','final','proof','social','other'));
drop policy if exists klien_assets_add on public.assets;
create policy klien_assets_add on public.assets for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and kind in ('logo','icon','reference','footage','proof','social') and uploaded_by = auth.uid());
drop policy if exists klien_assets_del on public.assets;
create policy klien_assets_del on public.assets for delete to authenticated
  using (client_id in (select public.my_client_ids()) and uploaded_by = auth.uid() and kind in ('logo','icon','reference','footage','social'));

-- 3. Hasil Intake
create table public.brand_intake (
  client_id     uuid primary key references public.clients(id) on delete cascade,
  brand_profile jsonb not null default '{}',     -- hasil otomatis + suntingan manual (yang dibaca Style Resolver)
  auto_profile  jsonb not null default '{}',     -- hasil mentah agen terakhir (pembanding)
  overrides     jsonb not null default '{}',     -- {"tone": …, "products": […]} — field yang dikunci tim; tidak ditimpa agen
  sources       jsonb not null default '[]',     -- dari mana saja: form, brand_kit, instagram, screenshot, ai
  engine        text not null default 'rules' check (engine in ('rules','ai','manual')),
  status        text not null default 'draft' check (status in ('draft','reviewed')),
  needs_review  text[] not null default '{}',    -- field yang tebakannya lemah → minta dicek manusia
  run_count     int not null default 0,
  updated_by    uuid references auth.users(id),
  updated_at    timestamptz not null default now()
);

-- 4. Creative Spec per klien di tabel creative_specs
alter table public.creative_specs
  alter column format drop not null,
  add column if not exists kind         text not null default 'slot' check (kind in ('client','slot')),
  add column if not exists version      int,
  add column if not exists spec         jsonb,                       -- {locked_brand, signature_applied, reference_direction, weight, quality_checklist, …}
  add column if not exists overrides    jsonb not null default '{}', -- path → nilai yang diedit manual; dipertahankan saat disusun ulang
  add column if not exists weight_client int check (weight_client between 50 and 90),
  add column if not exists is_active    boolean not null default false,
  add column if not exists source       text check (source in ('resolver','manual')),
  add column if not exists notes        text;
alter table public.creative_specs add constraint creative_specs_kind_shape check (
  (kind = 'slot' and format is not null) or (kind = 'client' and spec is not null and version is not null));
create unique index creative_spec_client_ver on public.creative_specs (client_id, version) where kind = 'client';
create unique index creative_spec_client_active on public.creative_specs (client_id) where kind = 'client' and is_active;

-- versi otomatis + hanya satu versi aktif; versi lama tidak diubah isinya
create or replace function public.creative_spec_version() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'client' then return new; end if;
  select coalesce(max(version),0)+1 into new.version from creative_specs where client_id = new.client_id and kind = 'client';
  update creative_specs set is_active = false where client_id = new.client_id and kind = 'client' and is_active;
  new.is_active := true; return new;
end $$;
create trigger creative_spec_ver before insert on public.creative_specs for each row execute function public.creative_spec_version();
create or replace function public.creative_spec_immutable() returns trigger language plpgsql as $$
begin
  if old.kind = 'client' and (new.spec is distinct from old.spec or new.overrides is distinct from old.overrides or new.version <> old.version) then
    raise exception 'Creative Spec berversi: simpan sebagai versi baru' using errcode = '22023'; end if;
  return new;
end $$;
create trigger creative_spec_upd before update on public.creative_specs for each row execute function public.creative_spec_immutable();

-- tim boleh menyimpan versi spec baru & suntingan brand profile untuk klien yang ditugaskan
create policy tim_specs_add on public.creative_specs for insert to authenticated
  with check (public.my_role() = 'tim' and kind = 'client' and client_id in (select public.my_task_client_ids()));

-- 5. Instagram (Graph API dengan izin klien)
create table public.ig_connections (
  client_id      uuid primary key references public.clients(id) on delete cascade,
  ig_user_id     text not null,
  username       text,
  access_token   text not null,                  -- token jangka panjang; hanya service role yang bisa membaca (tidak ada policy)
  token_expires  timestamptz,
  scopes         text[] not null default '{}',
  connected_by   uuid references auth.users(id),
  connected_at   timestamptz not null default now(),
  revoked_at     timestamptz
);
create table public.ig_snapshots (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  source      text not null check (source in ('graph_api','screenshot','manual')),
  profile     jsonb not null default '{}',       -- username, bio, followers, kategori
  media       jsonb not null default '[]',       -- caption, tipe, waktu, like/komentar (maks 30 terakhir)
  fetched_at  timestamptz not null default now()
);
create index ig_snapshots_client on public.ig_snapshots (client_id, fetched_at desc);
-- status sambungan IG tanpa membuka token
create or replace view public.ig_status with (security_invoker = true) as
  select s.client_id, s.source, s.profile->>'username' as username, s.fetched_at
  from (select distinct on (client_id) * from ig_snapshots order by client_id, fetched_at desc) s;

-- 6. Event: brand kit berubah HANYA bila isi kit berubah (bukan kolom hitungan) — cegah loop
create or replace function public.on_brand_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.palette, new.grading, new.typography, new.voice, new.wordmark, new.logo_mode, new.logo_asset_id, new.icon_asset_id)
      is not distinct from (old.palette, old.grading, old.typography, old.voice, old.wordmark, old.logo_mode, old.logo_asset_id, old.icon_asset_id) then
    return new; end if;
  perform public.emit_event('brand_kit.updated', new.client_id, jsonb_build_object('completeness', new.completeness));
  return new;
end $$;
-- House Style agensi terbit → semua Creative Spec klien disusun ulang
create or replace function public.on_house_style_published() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.client_id is null then perform public.emit_event('house_style.published', null, jsonb_build_object('house_style_id', new.id, 'version', new.version)); end if;
  return new;
end $$;
create trigger house_style_published after insert on public.house_style for each row execute function public.on_house_style_published();
-- bobot klien berubah → susun ulang spec
create or replace function public.on_style_weight() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.style_weight is distinct from old.style_weight then perform public.emit_event('style.weight_changed', new.id, jsonb_build_object('weight', new.style_weight)); end if;
  return new;
end $$;
create trigger clients_style_weight after update of style_weight on public.clients for each row execute function public.on_style_weight();

-- 7. RPC untuk staf (emit_event tidak bisa dipanggil langsung)
create or replace function public.request_intake(p_client uuid) returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner() or (public.my_role() = 'tim' and p_client in (select public.my_task_client_ids()))) then
    raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  return public.emit_event('intake.requested', p_client, jsonb_build_object('by', auth.uid()));
end $$;
create or replace function public.request_resolve(p_client uuid) returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner() or (public.my_role() = 'tim' and p_client in (select public.my_task_client_ids()))) then
    raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  return public.emit_event('style.resolve_requested', p_client, jsonb_build_object('by', auth.uid()));
end $$;
-- Simpan suntingan manual brand profile (owner/tim yang ditugaskan). Field di p_overrides dikunci dari agen.
create or replace function public.save_brand_profile(p_client uuid, p_profile jsonb, p_overrides jsonb, p_reviewed boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner() or (public.my_role() = 'tim' and p_client in (select public.my_task_client_ids()))) then
    raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  if jsonb_typeof(p_profile) <> 'object' or jsonb_typeof(p_overrides) <> 'object' then raise exception 'Format brand profile tidak valid' using errcode = '22023'; end if;
  insert into brand_intake (client_id, brand_profile, overrides, engine, status, updated_by, updated_at)
  values (p_client, p_profile, p_overrides, 'manual', case when p_reviewed then 'reviewed' else 'draft' end, auth.uid(), now())
  on conflict (client_id) do update set brand_profile = excluded.brand_profile, overrides = excluded.overrides,
    status = excluded.status, updated_by = excluded.updated_by, updated_at = now(),
    needs_review = array(select x from unnest(brand_intake.needs_review) x where not (excluded.overrides ? x));
  perform public.emit_event('intake.completed', p_client, jsonb_build_object('manual', true, 'at', now()));
end $$;

insert into public.job_routes (event_type, job_type, delay_s) values
  ('client.created',          'run_intake',        90),   -- setelah impor & kit awal
  ('brand_kit.updated',       'run_intake',        120),  -- jeda supaya beberapa perubahan kit digabung
  ('intake.requested',        'run_intake',        0),
  ('ig.connected',            'run_intake',        0),
  ('intake.completed',        'resolve_style',     0),
  ('style.resolve_requested', 'resolve_style',     0),
  ('style.weight_changed',    'resolve_style',     0),
  ('house_style.published',   'resolve_style_all', 0)
on conflict do nothing;

-- 8. RLS
do $$ declare t text; begin
  foreach t in array array['brand_intake','ig_connections','ig_snapshots'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
create policy owner_all on public.brand_intake for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy tim_intake on public.brand_intake for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy owner_all on public.ig_snapshots for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy klien_ig on public.ig_snapshots for select to authenticated using (client_id in (select public.my_client_ids()));
create policy tim_ig on public.ig_snapshots for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
-- ig_connections: TANPA policy untuk authenticated → hanya service role (server) yang bisa membaca token
grant select, insert, update, delete on public.brand_intake, public.ig_snapshots to authenticated;
grant select on public.ig_status to authenticated;
revoke all on public.ig_connections from anon, authenticated;
revoke all on function public.request_intake(uuid), public.request_resolve(uuid), public.save_brand_profile(uuid,jsonb,jsonb,boolean) from public, anon;
grant execute on function public.request_intake(uuid), public.request_resolve(uuid), public.save_brand_profile(uuid,jsonb,jsonb,boolean) to authenticated;
