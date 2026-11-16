-- =====================================================================
-- 0007 · TAHAP 5 — Agent Desain, Feed Mockup, Mockup 3D, Halaman Pitching
-- Desain dirender dari template SVG (warna, font, logo dari locked_brand; komposisi dari signature_applied).
-- Image model hanya untuk elemen pendukung dan selalu ditandai (support.ai = true).
-- Feed mockup + mockup 3D wajib siap sebelum pitching dimulai dan sebelum klien membayar (pitch_readiness).
-- =====================================================================

-- 1. Klien: pengecualian manual (owner) bila mockup memang tidak relevan
alter table public.clients
  add column if not exists mockup_waived      boolean not null default false,
  add column if not exists mockup_waived_note text;

-- 2. Desain per slot (berversi). svg memakai href "asset:<uuid>" yang diganti URL bertanda tangan saat dibaca.
create table public.designs (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients(id) on delete cascade,
  slot_id      uuid not null references public.content_calendar(id) on delete cascade,
  version      int  not null default 1,
  frame        int  not null default 0 check (frame between 0 and 9),     -- carousel: 0 = cover
  template     text not null,                                            -- kunci template (panggung, editorial, …)
  composition  text,                                                     -- nama komposisi House Style
  width        int  not null check (width in (1080)),
  height       int  not null check (height in (1080, 1350, 1920)),
  svg          text not null check (length(svg) < 400000),
  props        jsonb not null default '{}',                              -- teks, warna, aset yang dipakai
  checks       jsonb not null default '[]',                              -- [{level, msg}] kontras, safe zone, identitas
  support      jsonb not null default '{"ai":false}',                    -- elemen pendukung: {ai, engine, prompt, asset_id}
  engine       text not null default 'template' check (engine in ('template','template+image','manual')),
  spec_version int,
  copy_version int,
  png_asset_id uuid references public.assets(id) on delete set null,
  status       text not null default 'review' check (status in ('draft','review','changes','approved')),
  note         text,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  unique (slot_id, frame, version)
);
create index designs_client on public.designs (client_id, created_at desc);
create or replace view public.designs_latest with (security_invoker = true) as
  select distinct on (slot_id, frame) * from public.designs order by slot_id, frame, version desc;

-- 3. Mockup 3D packaging & merchandise (sesuai permintaan klien)
create table public.mockup_items (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients(id) on delete cascade,
  obj             text not null check (obj in ('kaos','kemeja','box','totebag','tumbler','lanyard','mug','paperbag','topi')),
  color           text not null default 'primary' check (color in ('primary','secondary','accent','light','dark')),
  design_asset_id uuid references public.assets(id) on delete set null,  -- desain final dari tim (menimpa logo)
  note            text check (length(note) <= 600),
  status          text not null default 'requested' check (status in ('requested','in_progress','review','changes','approved')),
  round           int  not null default 0,
  requested_by    uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 4. Tautan pitching untuk klien (token acak, disimpan hash-nya saja)
create table public.pitch_links (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.clients(id) on delete cascade,
  token_hash     text not null unique,
  expires_at     timestamptz not null,
  revoked        boolean not null default false,
  views          int not null default 0,
  last_viewed_at timestamptz,
  created_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now()
);

-- 5. Kesiapan pitching: feed mockup (paket konten) + mockup 3D (paket packaging/3D) + strategi
create or replace function public.pitch_readiness(p_client uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare needs_feed boolean; needs_mock boolean; feed_needed int; designed int; approved int; mock_done int; mock_total int; has_strat boolean; waived boolean;
begin
  -- auth.uid() kosong = server (service role); fungsi ini tidak diberikan ke anon
  if auth.uid() is not null and not (public.can_work_on(p_client) or p_client in (select public.my_client_ids())) then
    raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501';
  end if;
  select coalesce(mockup_waived, false) into waived from clients where id = p_client;
  select exists (select 1 from client_services where client_id = p_client and service_id in ('p-smm','p-ads','s-design')),
         exists (select 1 from client_services where client_id = p_client and service_id in ('p-pack','s-3d'))
    into needs_feed, needs_mock;
  -- 9 slot = 3 baris grid profil (cukup untuk "sekarang vs rencana"); kurang bila kalender memang lebih sedikit
  select least(9, count(*)) into feed_needed from content_calendar where client_id = p_client and format <> 'story';
  select count(distinct d.slot_id), count(distinct d.slot_id) filter (where d.status = 'approved') into designed, approved
    from designs_latest d where d.client_id = p_client and d.frame = 0 and d.status in ('review','approved');
  select count(*) filter (where status in ('review','approved')), count(*) into mock_done, mock_total from mockup_items where client_id = p_client;
  select exists (select 1 from strategies where client_id = p_client) into has_strat;
  return jsonb_build_object(
    'ready', waived or ((not needs_feed or (feed_needed > 0 and designed >= feed_needed)) and (not needs_mock or mock_done >= 1)),
    'waived', waived,
    'feed', jsonb_build_object('required', needs_feed, 'needed', feed_needed, 'designed', designed, 'approved', approved),
    'mockup3d', jsonb_build_object('required', needs_mock, 'done', mock_done, 'total', mock_total),
    'strategy', has_strat);
end $$;

-- 6. Copy disetujui → Agent Desain merender slot
create or replace function public.on_copy_approved() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.copy_status = 'approved' and old.copy_status is distinct from 'approved' then
    perform public.emit_event('copy.approved', new.client_id, jsonb_build_object('slot_id', new.id));
  end if;
  return new;
end $$;
create trigger content_copy_approved after update of copy_status on public.content_calendar for each row execute function public.on_copy_approved();

-- 7. Putusan review desain (owner/tim)
create or replace function public.decide_design(p_design uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d designs;
begin
  select * into d from designs where id = p_design;
  if d.id is null or not public.can_work_on(d.client_id) then raise exception 'Anda tidak punya akses ke desain ini' using errcode = '42501'; end if;
  if p_decision not in ('approved','changes') then raise exception 'Putusan tidak dikenal' using errcode = '22023'; end if;
  if p_decision = 'changes' and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Tulis catatan revisinya' using errcode = '22023'; end if;
  if exists (select 1 from designs where slot_id = d.slot_id and frame = d.frame and version > d.version) then raise exception 'Sudah ada versi lebih baru' using errcode = '22023'; end if;
  update designs set status = p_decision, note = p_note, decided_at = now() where id = p_design;
  if p_decision = 'changes' then perform public.emit_event('design.changes', d.client_id, jsonb_build_object('slot_id', d.slot_id, 'note', p_note)); end if;
end $$;

-- 8. Klien meminta mockup 3D dari portal
create or replace function public.request_mockup(p_client uuid, p_obj text, p_color text default 'primary', p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  if not (public.can_work_on(p_client) or p_client in (select public.my_client_ids())) then raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  if (select count(*) from mockup_items where client_id = p_client) >= 20 then raise exception 'Maksimal 20 mockup per klien' using errcode = '22023'; end if;
  insert into mockup_items (client_id, obj, color, note, requested_by) values (p_client, p_obj, coalesce(p_color, 'primary'), nullif(trim(p_note), ''), auth.uid()) returning id into mid;
  perform public.emit_event('mockup.requested', p_client, jsonb_build_object('mockup_id', mid, 'obj', p_obj));
  return mid;
end $$;

insert into public.job_routes (event_type, job_type, delay_s) values
  ('copy.approved',     'render_design',     5),
  ('design.changes',    'render_design',     0),
  ('strategy.approved', 'render_design_batch', 60),    -- draf desain dari copy draf untuk feed mockup pitching
  ('meeting.scheduled', 'pitch_prep',        0),
  ('mockup.requested',  'notify_mockup',     0)
on conflict do nothing;

-- 9. RLS
do $$ declare t text; begin
  foreach t in array array['designs','mockup_items','pitch_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;
create policy tim_designs   on public.designs for select to authenticated using (public.can_work_on(client_id));
create policy tim_designs_i on public.designs for insert to authenticated with check (public.my_role() = 'tim' and public.can_work_on(client_id));
create policy klien_designs on public.designs for select to authenticated using (status = 'approved' and client_id in (select public.my_client_ids()));
create policy tim_mock      on public.mockup_items for select to authenticated using (public.can_work_on(client_id));
create policy tim_mock_u    on public.mockup_items for update to authenticated using (public.my_role() = 'tim' and public.can_work_on(client_id)) with check (public.can_work_on(client_id));
create policy klien_mock    on public.mockup_items for select to authenticated using (client_id in (select public.my_client_ids()));
create policy tim_pitch     on public.pitch_links for select to authenticated using (public.can_work_on(client_id));
create policy tim_pitch_i   on public.pitch_links for insert to authenticated with check (public.my_role() = 'tim' and public.can_work_on(client_id));
create policy tim_pitch_u   on public.pitch_links for update to authenticated using (public.my_role() = 'tim' and public.can_work_on(client_id)) with check (public.can_work_on(client_id));
revoke execute on function public.pitch_readiness(uuid) from public, anon;
grant execute on function public.pitch_readiness(uuid) to authenticated;
grant select, insert, update, delete on public.designs, public.mockup_items, public.pitch_links to authenticated;
grant select on public.designs_latest to authenticated;
grant execute on function public.decide_design(uuid,text,text), public.request_mockup(uuid,text,text,text) to authenticated;
