-- =====================================================================
-- 0006 — Tahap 4: Agent Strategi + Agent Copywriter
--  • kuota konten per paket (services.quota) + override per klien
--  • strategies       : rencana bulanan (pilar & porsi, frekuensi, tema mingguan, slot) dari Creative Spec + kuota
--  • content_calendar : slot dari strategi + hasil Copywriter (JSON) + status copy + antrean review
--  • content_copies   : riwayat setiap versi copy (audit)
--  • writing_samples  : 3–5 contoh tulisan klien/brand untuk few-shot
-- =====================================================================

-- 1. Kuota (per bulan). feed = foto tunggal.
alter table public.services add column if not exists quota jsonb not null default '{}';
update public.services set quota = case id
  when 'p-smm'   then '{"feed":4,"carousel":4,"reels":4,"story":8}'
  when 'p-ads'   then '{"ads":4}'
  when 'p-video' then '{"reels":4}'
  when 's-edit'  then '{"reels":1}'
  when 's-design' then '{"feed":1}'
  when 's-copy'  then '{"feed":4}'
  else quota end;
alter table public.clients add column if not exists quota_override jsonb;   -- mis. {"reels":6} menimpa hitungan paket

-- kuota efektif klien = Σ(service.quota × qty) lalu ditimpa quota_override
create or replace function public.client_quota(p_client uuid) returns jsonb language sql stable security definer set search_path = public as $$
  with base as (
    select k, sum((s.quota->>k)::int * greatest(cs.qty,1)) as n
    from client_services cs join services s on s.id = cs.service_id, jsonb_object_keys(s.quota) k
    where cs.client_id = p_client group by k)
  select coalesce((select jsonb_object_agg(k, n) from base), '{}'::jsonb) || coalesce((select quota_override from clients where id = p_client), '{}'::jsonb)
$$;

-- 2. Strategi bulanan
create table public.strategies (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients(id) on delete cascade,
  period       text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  plan         jsonb not null,                    -- {pillars, frequency, posting, weeks, rationale, slots}
  quota        jsonb not null default '{}',
  spec_version int,
  engine       text not null default 'rules' check (engine in ('rules','ai','manual')),
  status       text not null default 'draft' check (status in ('draft','approved')),
  created_by   uuid references auth.users(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  approved_by  uuid references auth.users(id),
  approved_at  timestamptz,
  unique (client_id, period)
);

-- 3. Slot konten: kolom strategi + copy
alter table public.content_calendar
  add column if not exists strategy_id  uuid references public.strategies(id) on delete set null,
  add column if not exists period       text,
  add column if not exists week         int,
  add column if not exists theme        text,
  add column if not exists objective    text,
  add column if not exists time_slot    text,
  add column if not exists copy         jsonb,          -- {hook, caption, cta, hashtags, script, frames, alt_text, notes, lint, engine, few_shot_ids, spec_version}
  add column if not exists copy_status  text not null default 'none' check (copy_status in ('none','draft','review','changes','approved')),
  add column if not exists copy_version int not null default 0,
  add column if not exists copy_note    text,           -- catatan revisi terakhir dari reviewer
  add column if not exists updated_at   timestamptz not null default now();
create index if not exists calendar_client_period on public.content_calendar (client_id, period, publish_at);

create table public.content_copies (
  id         uuid primary key default gen_random_uuid(),
  slot_id    uuid not null references public.content_calendar(id) on delete cascade,
  version    int not null,
  copy       jsonb not null,
  engine     text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (slot_id, version)
);

-- 4. Contoh tulisan untuk few-shot
create table public.writing_samples (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients(id) on delete cascade,
  text       text not null check (length(text) between 20 and 2200),
  kind       text not null default 'caption' check (kind in ('caption','hook','script')),
  source     text not null default 'manual' check (source in ('instagram','client','approved','manual')),
  featured   boolean not null default true,         -- dipakai sebagai few-shot
  note       text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- 5. Spec baru → event (Agent Strategi bisa menyusun rencana bulan berjalan/berikutnya bila belum ada)
create or replace function public.on_spec_created() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'client' then perform public.emit_event('spec.resolved', new.client_id, jsonb_build_object('version', new.version)); end if;
  return new;
end $$;
create trigger creative_spec_event after insert on public.creative_specs for each row execute function public.on_spec_created();

-- 6. RPC staf
create or replace function public.can_work_on(p_client uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or (public.my_role() = 'tim' and p_client in (select public.my_task_client_ids()))
$$;
create or replace function public.request_strategy(p_client uuid, p_period text) returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not public.can_work_on(p_client) then raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  if p_period !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Periode harus YYYY-MM' using errcode = '22023'; end if;
  return public.emit_event('strategy.requested', p_client, jsonb_build_object('period', p_period, 'by', auth.uid()));
end $$;

-- Setujui strategi → slot dibuat di kalender. Slot yang sudah punya copy/ditinjau dipertahankan.
create or replace function public.apply_strategy(p_strategy uuid) returns int language plpgsql security definer set search_path = public as $$
declare st strategies; s jsonb; n int := 0; i int := 0;
begin
  select * into st from strategies where id = p_strategy for update;
  if st.id is null then raise exception 'Strategi tidak ditemukan' using errcode = 'P0002'; end if;
  if not public.can_work_on(st.client_id) then raise exception 'Anda tidak punya akses ke klien ini' using errcode = '42501'; end if;
  delete from content_calendar where client_id = st.client_id and period = st.period and copy_status in ('none','draft') and status = 'draft';
  for s in select * from jsonb_array_elements(coalesce(st.plan->'slots','[]'::jsonb)) loop
    i := i + 1;
    if not exists (select 1 from content_calendar c where c.client_id = st.client_id and c.period = st.period
                   and c.publish_at = (s->>'publish_at')::timestamptz and c.format = s->>'format') then
      insert into content_calendar (client_id, position, publish_at, format, pillar, title, strategy_id, period, week, theme, objective, time_slot)
      values (st.client_id, i, (s->>'publish_at')::timestamptz, s->>'format', s->>'pillar', s->>'title', st.id, st.period, (s->>'week')::int, s->>'theme', s->>'objective', s->>'time');
      n := n + 1;
    end if;
  end loop;
  update strategies set status = 'approved', approved_by = auth.uid(), approved_at = now(), updated_at = now() where id = st.id;
  perform public.emit_event('strategy.approved', st.client_id, jsonb_build_object('strategy_id', st.id, 'period', st.period, 'slots', n));
  return n;
end $$;

create or replace function public.request_copy(p_slot uuid, p_note text default null) returns bigint language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select client_id into cid from content_calendar where id = p_slot;
  if cid is null or not public.can_work_on(cid) then raise exception 'Slot tidak ditemukan atau bukan tugas Anda' using errcode = '42501'; end if;
  return public.emit_event('copy.requested', cid, jsonb_build_object('slot_id', p_slot, 'note', p_note, 'by', auth.uid()));
end $$;

-- Simpan copy (dari agen atau suntingan manusia). p_submit = masuk antrean review (gate internal_qc).
create or replace function public.save_slot_copy(p_slot uuid, p_copy jsonb, p_engine text, p_submit boolean default true) returns int
language plpgsql security definer set search_path = public as $$
declare c content_calendar; v int;
begin
  select * into c from content_calendar where id = p_slot for update;
  if c.id is null then raise exception 'Slot tidak ditemukan' using errcode = 'P0002'; end if;
  if auth.uid() is not null and not public.can_work_on(c.client_id) then raise exception 'Anda tidak punya akses ke slot ini' using errcode = '42501'; end if;
  if jsonb_typeof(p_copy) <> 'object' or coalesce(p_copy->>'caption','') = '' then raise exception 'Copy belum lengkap (caption kosong)' using errcode = '22023'; end if;
  if c.copy_status = 'approved' and auth.uid() is null then raise exception 'Copy sudah disetujui; agen tidak menimpa' using errcode = '22023'; end if;
  v := c.copy_version + 1;
  insert into content_copies (slot_id, version, copy, engine) values (p_slot, v, p_copy, p_engine);
  update content_calendar set copy = p_copy, copy_version = v, copy_status = case when p_submit then 'review' else 'draft' end,
         caption = p_copy->>'caption', title = coalesce(nullif(p_copy->>'hook',''), title), updated_at = now() where id = p_slot;
  if p_submit and not exists (select 1 from review_gates where target_type = 'slot' and target_id = p_slot and gate = 'internal_qc' and status = 'pending') then
    insert into review_gates (client_id, target_type, target_id, gate, round, round_limit)
    values (c.client_id, 'slot', p_slot, 'internal_qc', (select count(*)+1 from review_gates where target_type='slot' and target_id=p_slot and gate='internal_qc'), 99);
  end if;
  return v;
end $$;

-- Putusan antrean review copy (owner/tim): approved → slot siap produksi; changes → kembali ke Copywriter dengan catatan
create or replace function public.decide_copy(p_slot uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid; cid uuid;
begin
  select client_id into cid from content_calendar where id = p_slot;
  if cid is null or not public.can_work_on(cid) then raise exception 'Anda tidak punya akses ke slot ini' using errcode = '42501'; end if;
  select id into g from review_gates where target_type = 'slot' and target_id = p_slot and gate = 'internal_qc' and status = 'pending';
  if g is null then raise exception 'Copy ini tidak sedang di antrean review' using errcode = 'P0002'; end if;
  perform public.decide_gate(g, p_decision, p_note);
  update content_calendar set copy_status = case when p_decision = 'approved' then 'approved' else 'changes' end,
         status = case when p_decision = 'approved' and status = 'draft' then 'ready' else status end,
         copy_note = case when p_decision = 'approved' then null else p_note end, updated_at = now() where id = p_slot;
end $$;

insert into public.job_routes (event_type, job_type, delay_s) values
  ('spec.resolved',      'plan_strategy',    30),
  ('strategy.requested', 'plan_strategy',    0),
  ('strategy.approved',  'write_copy_batch', 0),
  ('copy.requested',     'write_copy',       0)
on conflict do nothing;

-- 7. RLS
do $$ declare t text; begin
  foreach t in array array['strategies','content_copies','writing_samples'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;
create policy tim_strategies on public.strategies for select to authenticated using (public.can_work_on(client_id));
create policy tim_strategies_w on public.strategies for insert to authenticated with check (public.my_role() = 'tim' and public.can_work_on(client_id));
create policy tim_strategies_u on public.strategies for update to authenticated using (public.my_role() = 'tim' and public.can_work_on(client_id)) with check (public.can_work_on(client_id));
create policy tim_copies on public.content_copies for select to authenticated
  using (exists (select 1 from content_calendar c where c.id = slot_id and public.can_work_on(c.client_id)));
create policy tim_samples on public.writing_samples for select to authenticated using (public.can_work_on(client_id));
create policy tim_samples_w on public.writing_samples for insert to authenticated with check (public.my_role() = 'tim' and public.can_work_on(client_id));
grant select, insert, update, delete on public.strategies, public.content_copies, public.writing_samples to authenticated;
revoke all on function public.request_strategy(uuid,text), public.apply_strategy(uuid), public.request_copy(uuid,text), public.save_slot_copy(uuid,jsonb,text,boolean), public.decide_copy(uuid,text,text), public.client_quota(uuid) from public, anon;
grant execute on function public.request_strategy(uuid,text), public.apply_strategy(uuid), public.request_copy(uuid,text), public.save_slot_copy(uuid,jsonb,text,boolean), public.decide_copy(uuid,text,text), public.client_quota(uuid), public.can_work_on(uuid) to authenticated;
