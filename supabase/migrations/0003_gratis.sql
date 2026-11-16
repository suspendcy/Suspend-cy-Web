-- =====================================================================
-- 0003 — Mode tanpa biaya API: QRIS manual, antrean WhatsApp (wa.me), jadwal meeting + kalender, email anti-dobel.
-- Tidak mengubah tabel lama selain menambah kolom bukti bayar di payments.
-- =====================================================================

-- 1. Pengaturan agensi (QRIS, info rekening, dll). Hanya owner.
create table public.app_settings (
  key        text primary key check (key ~ '^[a-z_]{2,40}$'),
  value      jsonb not null default '{}',
  updated_by uuid references auth.users(id) default auth.uid(),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('payment', '{"qris_path": null, "bank_text": "", "note": "Setelah membayar, unggah bukti transfer supaya kami bisa konfirmasi lebih cepat."}')
on conflict do nothing;

-- 2. Pembayaran manual: klien mengunggah bukti, owner menandai lunas/menolak.
alter table public.payments
  add column proof_asset_id uuid references public.assets(id) on delete set null,
  add column claimed_at     timestamptz,
  add column decided_by     uuid references auth.users(id),
  add column decision_note  text;

-- 3. Antrean WhatsApp gratis: sistem menyiapkan pesan + tautan wa.me, tim cukup menekan "Kirim".
create table public.wa_outbox (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid references public.clients(id) on delete cascade,
  to_number  text not null check (to_number ~ '^62[0-9]{8,13}$'),
  body       text not null check (length(body) between 1 and 2000),
  purpose    text not null,                          -- welcome, receipt, meeting, …
  idem_key   text unique,
  status     text not null default 'ready' check (status in ('ready','sent','skipped')),
  sent_by    uuid references auth.users(id),
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Jadwal meeting/pitching → event meeting.scheduled → job membuat Google Calendar + Meet (bila diatur) atau file .ics.
create table public.meetings (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients(id) on delete cascade,
  title             text not null default 'Pitching',
  mode              text not null check (mode in ('online','offline')),
  starts_at         timestamptz not null,
  ends_at           timestamptz not null,
  location          text,                            -- alamat (offline) atau tautan manual (online)
  meet_url          text check (meet_url is null or meet_url ~ '^https://'),
  calendar_event_id text,
  status            text not null default 'scheduled' check (status in ('scheduled','done','cancelled')),
  created_by        uuid references auth.users(id) default auth.uid(),
  created_at        timestamptz not null default now(),
  check (ends_at > starts_at)
);
create or replace function public.on_meeting() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public.emit_event('meeting.scheduled', new.client_id, jsonb_build_object('meeting_id', new.id));
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then perform public.emit_event('meeting.cancelled', new.client_id, jsonb_build_object('meeting_id', new.id));
  elsif new.starts_at <> old.starts_at then
    perform public.emit_event('meeting.rescheduled', new.client_id, jsonb_build_object('meeting_id', new.id, 'v', extract(epoch from new.starts_at)::bigint));
  end if;
  return new;
end $$;
create trigger meetings_event after insert or update of status, starts_at on public.meetings for each row execute function public.on_meeting();

-- 5. Email anti-dobel (SMTP tidak punya idempotency key bawaan).
create table public.sent_mails (
  idem_key text primary key,
  sent_at  timestamptz not null default now()
);

-- 6. Aturan orchestrator baru
insert into public.job_routes (event_type, job_type, delay_s) values
  ('meeting.scheduled',   'schedule_meeting', 0),
  ('meeting.rescheduled', 'schedule_meeting', 0),
  ('meeting.cancelled',   'cancel_meeting',   0),
  ('client.created',      'wa_welcome',       0),
  ('payment.claimed',     'notify_owner_payment', 0)
on conflict do nothing;

-- 7. Klien menyatakan "sudah bayar" + bukti (lewat API dengan pengecekan kepemilikan).
create or replace function public.claim_payment(p_payment uuid, p_proof uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select i.client_id into cid from payments p join invoices i on i.id = p.invoice_id where p.id = p_payment and p.status = 'pending' and p.provider = 'manual';
  if cid is null then raise exception 'Pembayaran tidak ditemukan atau sudah diproses' using errcode = 'P0002'; end if;
  if not (public.is_owner() or cid in (select public.my_client_ids())) then raise exception 'Bukan pembayaran Anda' using errcode = '42501'; end if;
  if p_proof is not null and not exists (select 1 from assets where id = p_proof and client_id = cid and kind = 'proof') then
    raise exception 'Bukti bayar tidak valid' using errcode = '22023'; end if;
  update payments set proof_asset_id = coalesce(p_proof, proof_asset_id), claimed_at = now() where id = p_payment;
  perform public.emit_event('payment.claimed', cid, jsonb_build_object('payment_id', p_payment));
end $$;

-- Owner menandai lunas / menolak (dicatat siapa & alasannya).
create or replace function public.decide_payment(p_payment uuid, p_paid boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  if not p_paid and coalesce(trim(p_note),'') = '' then raise exception 'Tulis alasan penolakan' using errcode = '22023'; end if;
  update payments set status = case when p_paid then 'paid' else 'failed' end,
         paid_at = case when p_paid then now() end, method = coalesce(method, 'qris-manual'),
         decided_by = auth.uid(), decision_note = p_note
   where id = p_payment and status = 'pending';
  if not found then raise exception 'Pembayaran sudah diproses' using errcode = 'P0002'; end if;
end $$;

-- 8. RLS & hak akses
do $$ declare t text; begin
  foreach t in array array['app_settings','wa_outbox','meetings','sent_mails'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;
create policy tim_wa on public.wa_outbox for select to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_wa_send on public.wa_outbox for update to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()))
  with check (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy tim_meetings on public.meetings for all to authenticated using (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()))
  with check (public.my_role() = 'tim' and client_id in (select public.my_task_client_ids()));
create policy klien_meetings on public.meetings for select to authenticated using (client_id in (select public.my_client_ids()));
grant select, insert, update, delete on public.app_settings, public.wa_outbox, public.meetings, public.sent_mails to authenticated;
revoke all on function public.claim_payment(uuid,uuid), public.decide_payment(uuid,boolean,text), public.on_meeting() from public, anon;
grant execute on function public.claim_payment(uuid,uuid), public.decide_payment(uuid,boolean,text) to authenticated;
