-- =====================================================================
-- 0008 · TAHAP 8 — Agent Editor/Videographer
-- Footage mentah per slot → worker video (ffmpeg + Whisper) → EDL (daftar potongan) → render final 9:16.
-- Hasil selalu bisa direvisi: EDL disunting di UI lalu dirender ulang sebagai versi baru.
-- Worker berjalan di luar Vercel (komputer studio/VPS) memakai service role dari env-nya sendiri.
-- =====================================================================

-- 0. Jenis aset baru: hasil render video & musik berlisensi agensi (client_id null, folder agency/music/)
alter table public.assets drop constraint if exists assets_kind_check;
alter table public.assets add constraint assets_kind_check check (kind in ('logo','icon','reference','footage','design','final','proof','social','video','music','other'));

-- 1. Footage per slot (urutan + peran). Berkas di storage: <client_id>/footage/<slot_id>/<nama>
create table public.slot_footage (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  slot_id     uuid not null references public.content_calendar(id) on delete cascade,
  asset_id    uuid not null references public.assets(id) on delete cascade,
  ord         int  not null default 0,
  role        text not null default 'a_roll' check (role in ('a_roll','b_roll')),   -- a_roll: ada ucapan/talent · b_roll: visual pendukung
  probe       jsonb,                                                                -- diisi worker: durasi, resolusi, fps, audio
  note        text check (length(note) <= 300),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (slot_id, asset_id)
);
create index slot_footage_slot on public.slot_footage (slot_id, ord);

-- 2. Pustaka musik berlisensi (owner). Hanya musik dengan keterangan lisensi yang boleh dipakai worker.
create table public.music_tracks (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  artist     text,
  mood       text[] not null default '{}',
  energy     text not null default 'sedang' check (energy in ('tenang','sedang','tinggi')),
  bpm        int check (bpm between 40 and 220),
  duration_s numeric,
  asset_id   uuid not null references public.assets(id) on delete restrict,
  license    text not null check (length(license) >= 8),      -- mis. "YouTube Audio Library — bebas komersial, tanpa atribusi"
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Grading khusus klien (di atas preset House Style), disimpan di brand kit
alter table public.brand_profiles add column if not exists video_grade jsonb not null default '{}';

-- 4. Hasil edit berversi
create table public.video_edits (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id) on delete cascade,
  slot_id       uuid not null references public.content_calendar(id) on delete cascade,
  version       int  not null,
  status        text not null default 'queued' check (status in ('queued','processing','review','changes','approved','failed')),
  mode          text not null default 'auto' check (mode in ('auto','revise')),   -- auto: analisis + rencana baru · revise: render EDL suntingan
  edl           jsonb,                     -- rencana potongan; pada mode revise diisi saat antre
  analysis      jsonb,                     -- probe, adegan, jeda, transkrip per klip
  checks        jsonb not null default '[]',
  engine        jsonb not null default '{}',  -- {transcribe, render, worker}
  output_asset_id uuid references public.assets(id) on delete set null,
  thumb_asset_id  uuid references public.assets(id) on delete set null,
  srt           text,
  duration_s    numeric,
  note          text,                      -- catatan revisi dari reviewer
  error         text,
  worker        text,
  attempts      int not null default 0,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  started_at    timestamptz,
  finished_at   timestamptz,
  decided_at    timestamptz,
  unique (slot_id, version)
);
create index video_edits_queue on public.video_edits (status, created_at) where status = 'queued';

-- 5. Minta edit (otomatis dari footage, atau revisi dengan EDL suntingan)
create or replace function public.request_video_edit(p_slot uuid, p_note text default null, p_edl jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare s content_calendar; v int; eid uuid;
begin
  select * into s from content_calendar where id = p_slot;
  if s.id is null then raise exception 'Slot tidak ditemukan' using errcode = 'P0002'; end if;
  if auth.uid() is not null and not public.can_work_on(s.client_id) then raise exception 'Anda tidak punya akses ke slot ini' using errcode = '42501'; end if;
  if not exists (select 1 from slot_footage where slot_id = p_slot) then raise exception 'Unggah footage dulu untuk slot ini' using errcode = '22023'; end if;
  if exists (select 1 from video_edits where slot_id = p_slot and status in ('queued','processing')) then raise exception 'Masih ada edit yang sedang diproses untuk slot ini' using errcode = '22023'; end if;
  if p_edl is not null and (jsonb_typeof(p_edl->'segments') <> 'array' or jsonb_array_length(p_edl->'segments') = 0) then raise exception 'EDL tidak valid: segments kosong' using errcode = '22023'; end if;
  select coalesce(max(version), 0) + 1 into v from video_edits where slot_id = p_slot;
  insert into video_edits (client_id, slot_id, version, mode, edl, note, created_by)
    values (s.client_id, p_slot, v, case when p_edl is null then 'auto' else 'revise' end, p_edl, nullif(trim(p_note), ''), auth.uid()) returning id into eid;
  perform public.emit_event('video.requested', s.client_id, jsonb_build_object('slot_id', p_slot, 'edit_id', eid, 'version', v));
  return eid;
end $$;

-- 6. Worker mengambil antrean (service role saja). SKIP LOCKED → banyak worker aman.
create or replace function public.claim_video_edit(p_worker text) returns setof public.video_edits
language plpgsql security definer set search_path = public as $$
begin
  return query
  update video_edits e set status = 'processing', started_at = now(), worker = p_worker, attempts = e.attempts + 1
   where e.id = (select id from video_edits where status = 'queued' order by created_at for update skip locked limit 1)
  returning e.*;
end $$;
-- edit yang macet > 45 menit dikembalikan ke antrean (maks 3 percobaan)
create or replace function public.requeue_stuck_video() returns int language sql security definer set search_path = public as $$
  with x as (update video_edits set status = case when attempts >= 3 then 'failed' else 'queued' end,
                                  error = case when attempts >= 3 then 'Worker berhenti di tengah proses 3 kali' else error end
              where status = 'processing' and started_at < now() - interval '45 minutes' returning 1)
  select count(*)::int from x;
$$;
revoke execute on function public.claim_video_edit(text), public.requeue_stuck_video() from public, anon, authenticated;

-- 7. Hasil worker → event untuk notifikasi tim
create or replace function public.on_video_edit_done() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('review','failed') and old.status = 'processing' then
    perform public.emit_event(case when new.status = 'review' then 'video.rendered' else 'video.failed' end, new.client_id,
      jsonb_build_object('slot_id', new.slot_id, 'edit_id', new.id, 'version', new.version, 'error', new.error));
  end if;
  return new;
end $$;
create trigger video_edit_done after update of status on public.video_edits for each row execute function public.on_video_edit_done();

-- 8. Review internal
create or replace function public.decide_video(p_edit uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare e video_edits;
begin
  select * into e from video_edits where id = p_edit;
  if e.id is null or not public.can_work_on(e.client_id) then raise exception 'Anda tidak punya akses ke video ini' using errcode = '42501'; end if;
  if e.status <> 'review' then raise exception 'Video ini tidak sedang menunggu review' using errcode = '22023'; end if;
  if p_decision not in ('approved','changes') then raise exception 'Putusan tidak dikenal' using errcode = '22023'; end if;
  if p_decision = 'changes' and coalesce(length(trim(p_note)), 0) < 5 then raise exception 'Tulis catatan revisinya' using errcode = '22023'; end if;
  update video_edits set status = p_decision, note = coalesce(p_note, note), decided_at = now() where id = p_edit;
end $$;

-- 9. Footage baru → edit otomatis setelah jeda (menunggu unggahan lain selesai)
create or replace function public.on_footage_added() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.emit_event('footage.added', new.client_id, jsonb_build_object('slot_id', new.slot_id, 'footage_id', new.id));
  return new;
end $$;
create trigger slot_footage_added after insert on public.slot_footage for each row execute function public.on_footage_added();

insert into public.job_routes (event_type, job_type, delay_s) values
  ('footage.added',  'auto_video_edit',   180),
  ('video.rendered', 'notify_video',      0),
  ('video.failed',   'notify_video',      0)
on conflict do nothing;

-- 10. RLS
do $$ declare t text; begin
  foreach t in array array['slot_footage','music_tracks','video_edits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;
create policy tim_footage    on public.slot_footage for select to authenticated using (public.can_work_on(client_id));
create policy tim_footage_i  on public.slot_footage for insert to authenticated with check (public.my_role() = 'tim' and public.can_work_on(client_id));
create policy tim_footage_u  on public.slot_footage for update to authenticated using (public.my_role() = 'tim' and public.can_work_on(client_id)) with check (public.can_work_on(client_id));
create policy tim_footage_d  on public.slot_footage for delete to authenticated using (public.my_role() = 'tim' and public.can_work_on(client_id));
create policy klien_footage  on public.slot_footage for select to authenticated using (client_id in (select public.my_client_ids()));
create policy klien_footage_i on public.slot_footage for insert to authenticated with check (client_id in (select public.my_client_ids()) and role in ('a_roll','b_roll'));
create policy tim_music      on public.music_tracks for select to authenticated using (public.my_role() = 'tim' and active);
create policy tim_video      on public.video_edits for select to authenticated using (public.can_work_on(client_id));
create policy klien_video    on public.video_edits for select to authenticated using (status = 'approved' and client_id in (select public.my_client_ids()));
grant select, insert, update, delete on public.slot_footage, public.music_tracks, public.video_edits to authenticated;
grant execute on function public.request_video_edit(uuid,text,jsonb), public.decide_video(uuid,text,text) to authenticated;
