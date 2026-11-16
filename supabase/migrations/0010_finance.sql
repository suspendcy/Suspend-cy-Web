-- =====================================================================
-- 0010 · TAHAP 10 — Finance
-- 1. Invoice otomatis setelah approval klien + pengingat terjadwal (H-3, jatuh tempo, H+3, H+7)
-- 2. Gateway Midtrans/Xendit (VA, QRIS opsional) + webhook; transfer manual tetap tersedia
-- 3. Agent Finance: rekonsiliasi nominal (kurang bayar, lebih bayar, dobel, telat, ref tak dikenal); bukti transfer dibaca AI → owner konfirmasi
-- 4. Lunas → kuitansi + file final ke email pendaftaran, unduhan portal terbuka (job lama release_final_files)
-- 5. Halaman Keuangan: pemasukan per klien, biaya tim, bagi hasil (klien internal tanpa fee dikecualikan)
-- =====================================================================

-- 1. INVOICE: periode & sumber (cegah dobel untuk periode yang sama)
alter table public.invoices
  add column if not exists period text check (period is null or period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column if not exists source text not null default 'manual' check (source in ('manual','auto','scheduled')),
  add column if not exists void_reason text;
create unique index if not exists invoices_auto_once on public.invoices (client_id, period) where source = 'auto' and status <> 'void';

-- harga paket per klien: harga sepakat → harga layanan; null = belum ada harga (invoice jadi draf untuk owner)
create or replace function public.client_invoice_items(p_client uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'desc', s.unit, 'qty', cs.qty, 'price', coalesce(cs.price, s.price)) order by s.sort), '[]')
  from client_services cs join services s on s.id = cs.service_id where cs.client_id = p_client;
$$;

-- invoice otomatis setelah klien menyetujui feed (paket bulanan) atau hasil (proyek). Idempoten per klien+periode.
create or replace function public.auto_invoice(p_client uuid, p_period text, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c clients; items jsonb; iid uuid; st text; existing uuid; monthly boolean;
begin
  select * into c from clients where id = p_client;
  if c.id is null or c.internal_no_fee then return null; end if;                -- klien internal tidak ditagih
  select id into existing from invoices where client_id = p_client and period = p_period and status <> 'void' limit 1;
  if existing is not null then return existing; end if;
  -- proyek (non-bulanan) yang sudah lunas tidak ditagih ulang tiap periode
  select bool_or(s.billing = 'bulanan') into monthly from client_services cs join services s on s.id = cs.service_id where cs.client_id = p_client;
  if not coalesce(monthly, false) and exists (select 1 from invoices where client_id = p_client and status in ('issued','paid')) then return null; end if;
  items := public.client_invoice_items(p_client);
  if jsonb_array_length(items) = 0 then return null; end if;
  st := case when exists (select 1 from jsonb_array_elements(items) i where i->>'price' is null) then 'draft' else 'issued' end;
  insert into invoices (client_id, title, items, period, source, due_on, status)
    values (p_client, case when coalesce(monthly, false) then 'Paket konten ' || p_period else 'Proyek ' || c.name end,
            (select jsonb_agg(case when i->>'price' is null then i || '{"price":0}' else i end) from jsonb_array_elements(items) i),
            p_period, 'auto', (now() at time zone 'Asia/Jakarta')::date + 7, 'draft') returning id into iid;
  if st = 'issued' then update invoices set status = 'issued' where id = iid; end if;   -- trigger invoice_issue → nomor, tanggal
  perform public.notify(p_client, 'team', 'invoice.' || st, case when st = 'issued' then 'Invoice otomatis terbit · ' || c.name else 'Draf invoice perlu harga · ' || c.name end,
    p_reason || case when st = 'draft' then '. Ada layanan tanpa harga: isi harga lalu terbitkan.' else '' end, '/dashboard/keuangan');
  return iid;
end $$;

-- 2. PENGINGAT TERJADWAL
create table public.invoice_reminders (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices(id) on delete cascade,
  kind        text not null check (kind in ('due_soon','due','overdue_3','overdue_7','manual')),
  sent_at     timestamptz not null default now(),
  channels    text[] not null default '{}',
  unique (invoice_id, kind)
);
-- terbit → event invoice.issued (handler menjadwalkan 4 pengingat via jobs.run_after) + kabar ke klien
create or replace function public.on_invoice_issued() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'issued' and old.status is distinct from 'issued' then
    perform public.emit_event('invoice.issued', new.client_id, jsonb_build_object('invoice_id', new.id, 'number', new.number, 'due_on', new.due_on, 'total', new.total));
    perform public.notify(new.client_id, 'client', 'invoice.issued', 'Invoice ' || new.number || ' issued', 'Total Rp' || to_char(new.total, 'FM999G999G999G999') || ', due ' || to_char(new.due_on, 'DD-MM-YYYY') || '. Pay via the portal (VA/QRIS/transfer).', '/portal/' || new.client_id);
  end if;
  return new;
end $$;
create trigger invoices_issued_event after update of status on public.invoices for each row execute function public.on_invoice_issued();

-- 3. PEMBAYARAN: nominal riil, bacaan bukti, anomali
alter table public.payments
  add column if not exists paid_amount numeric(14,0),
  add column if not exists proof_read jsonb,             -- {engine, amount, date, bank, sender, confidence, note}
  add column if not exists expires_at timestamptz;
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('pending','paid','failed','expired','refunded'));

create table public.finance_anomalies (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid references public.clients(id) on delete cascade,
  invoice_id  uuid references public.invoices(id) on delete cascade,
  payment_id  uuid references public.payments(id) on delete cascade,
  kind        text not null check (kind in ('underpaid','overpaid','duplicate','late','unknown_ref','proof_mismatch','expired')),
  expected    numeric(14,0),
  actual      numeric(14,0),
  detail      text,
  status      text not null default 'open' check (status in ('open','resolved','ignored')),
  resolution  text,
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (payment_id, kind)
);

-- AGENT FINANCE (deterministik): dijalankan setiap pembayaran berubah jadi lunas
create or replace function public.reconcile_payment(p_payment uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p payments; inv invoices; paid_sum numeric; amt numeric; flags text[] := '{}'; cname text;
begin
  select * into p from payments where id = p_payment;
  if p.id is null or p.status <> 'paid' then return '{}'; end if;
  select * into inv from invoices where id = p.invoice_id;
  select name into cname from clients where id = inv.client_id;
  amt := coalesce(p.paid_amount, p.amount);
  select coalesce(sum(coalesce(paid_amount, amount)), 0) into paid_sum from payments where invoice_id = inv.id and status = 'paid' and id <> p.id;
  if paid_sum >= inv.total then                                   -- invoice sudah lunas sebelumnya → dobel
    insert into finance_anomalies (client_id, invoice_id, payment_id, kind, expected, actual, detail)
      values (inv.client_id, inv.id, p.id, 'duplicate', 0, amt, 'Invoice sudah lunas sebelum pembayaran ini masuk. Perlu refund atau dialihkan ke tagihan berikutnya.') on conflict do nothing;
    flags := array_append(flags, 'duplicate');
  elsif paid_sum + amt < inv.total then
    insert into finance_anomalies (client_id, invoice_id, payment_id, kind, expected, actual, detail)
      values (inv.client_id, inv.id, p.id, 'underpaid', inv.total - paid_sum, amt, 'Kurang Rp' || to_char(inv.total - paid_sum - amt, 'FM999G999G999G999') || '. Invoice tetap belum lunas.') on conflict do nothing;
    flags := array_append(flags, 'underpaid');
  elsif paid_sum + amt > inv.total then
    insert into finance_anomalies (client_id, invoice_id, payment_id, kind, expected, actual, detail)
      values (inv.client_id, inv.id, p.id, 'overpaid', inv.total - paid_sum, amt, 'Lebih Rp' || to_char(paid_sum + amt - inv.total, 'FM999G999G999G999') || '.') on conflict do nothing;
    flags := array_append(flags, 'overpaid');
  end if;
  if inv.due_on is not null and (coalesce(p.paid_at, now()) at time zone 'Asia/Jakarta')::date > inv.due_on then
    insert into finance_anomalies (client_id, invoice_id, payment_id, kind, expected, actual, detail)
      values (inv.client_id, inv.id, p.id, 'late', null, null, 'Dibayar ' || ((coalesce(p.paid_at, now()) at time zone 'Asia/Jakarta')::date - inv.due_on) || ' hari setelah jatuh tempo.') on conflict do nothing;
    flags := array_append(flags, 'late');
  end if;
  if (p.proof_read->>'amount') is not null and (p.proof_read->>'amount')::numeric <> amt then
    insert into finance_anomalies (client_id, invoice_id, payment_id, kind, expected, actual, detail)
      values (inv.client_id, inv.id, p.id, 'proof_mismatch', amt, (p.proof_read->>'amount')::numeric, 'Nominal di bukti transfer berbeda dengan nominal yang dikonfirmasi.') on conflict do nothing;
    flags := array_append(flags, 'proof_mismatch');
  end if;
  if array_length(flags, 1) > 0 and flags <> array['late'] then
    perform public.notify(inv.client_id, 'team', 'finance.anomaly', 'Anomali pembayaran ' || coalesce(inv.number, '') || ' · ' || cname, array_to_string(flags, ', '), '/dashboard/keuangan');
  end if;
  return to_jsonb(flags);
end $$;

-- lunas bila total pembayaran riil ≥ total invoice (menggantikan versi 0001)
create or replace function public.on_payment_paid() returns trigger language plpgsql security definer set search_path = public as $$
declare paid numeric; tot numeric;
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status <> 'paid') then
    perform public.reconcile_payment(new.id);
    select coalesce(sum(coalesce(paid_amount, amount)),0) into paid from payments where invoice_id = new.invoice_id and status = 'paid';
    select total into tot from invoices where id = new.invoice_id;
    if paid >= tot then update invoices set status = 'paid' where id = new.invoice_id and status = 'issued'; end if;
  end if;
  return new;
end $$;

-- konfirmasi owner untuk transfer manual dengan nominal riil (default = nominal bacaan bukti / tagihan)
create or replace function public.confirm_payment(p_payment uuid, p_paid boolean, p_amount numeric default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare p payments;
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  select * into p from payments where id = p_payment for update;
  if p.id is null or p.status <> 'pending' then raise exception 'Pembayaran sudah diproses' using errcode = 'P0002'; end if;
  if not p_paid and coalesce(trim(p_note),'') = '' then raise exception 'Tulis alasan penolakan' using errcode = '22023'; end if;
  if p_paid and coalesce(p_amount, 1) <= 0 then raise exception 'Nominal harus lebih dari 0' using errcode = '22023'; end if;
  update payments set status = case when p_paid then 'paid' else 'failed' end, paid_amount = case when p_paid then coalesce(p_amount, (proof_read->>'amount')::numeric, amount) end,
         paid_at = case when p_paid then now() end, method = coalesce(method, 'transfer-manual'), decided_by = auth.uid(), decision_note = p_note where id = p_payment;
end $$;

create or replace function public.resolve_anomaly(p_id uuid, p_status text, p_note text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  if p_status not in ('resolved','ignored') or coalesce(length(trim(p_note)),0) < 3 then raise exception 'Isi status dan catatan penyelesaian' using errcode = '22023'; end if;
  update finance_anomalies set status = p_status, resolution = p_note, resolved_by = auth.uid(), resolved_at = now() where id = p_id and status = 'open';
  if not found then raise exception 'Anomali tidak ditemukan / sudah selesai' using errcode = 'P0002'; end if;
end $$;

-- 4. BIAYA TIM & BAGI HASIL
create table public.team_costs (
  id         uuid primary key default gen_random_uuid(),
  spent_on   date not null default (now() at time zone 'Asia/Jakarta')::date,
  kind       text not null check (kind in ('fee_proyek','gaji','freelance','tools','operasional','iklan','lainnya')),
  member_id  uuid references public.profiles(id) on delete set null,
  payee      text,                                   -- nama penerima bila bukan anggota
  client_id  uuid references public.clients(id) on delete set null,   -- biaya untuk klien tertentu (opsional)
  amount     numeric(14,0) not null check (amount > 0),
  note       text check (length(note) <= 300),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('finance', '{"shares":[{"name":"Foundation (Pantas Group)","pct":30},{"name":"Inventaris","pct":30},{"name":"Jossie","pct":40}],"reminder_days":[-3,0,3,7],"due_days":7}')
on conflict do nothing;

-- ringkasan Keuangan satu periode (YYYY-MM) atau tahun (YYYY). Klien internal tanpa fee dikecualikan dari pemasukan, biaya per klien, dan bagi hasil.
create or replace function public.finance_summary(p_period text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d0 date; d1 date; inc numeric; cost_all numeric; cost_int numeric; shares jsonb; per jsonb; profit numeric;
begin
  if not public.is_owner() then raise exception 'Khusus owner' using errcode = '42501'; end if;
  if p_period ~ '^\d{4}$' then d0 := (p_period || '-01-01')::date; d1 := d0 + interval '1 year';
  else d0 := (p_period || '-01')::date; d1 := d0 + interval '1 month'; end if;
  select coalesce(sum(coalesce(p.paid_amount, p.amount)), 0) into inc from payments p join invoices i on i.id = p.invoice_id join clients c on c.id = i.client_id
   where p.status = 'paid' and not c.internal_no_fee and (p.paid_at at time zone 'Asia/Jakarta')::date >= d0 and (p.paid_at at time zone 'Asia/Jakarta')::date < d1;
  select coalesce(sum(t.amount) filter (where c.id is null or not c.internal_no_fee), 0), coalesce(sum(t.amount) filter (where c.internal_no_fee), 0) into cost_all, cost_int
    from team_costs t left join clients c on c.id = t.client_id where t.spent_on >= d0 and t.spent_on < d1;
  select coalesce(jsonb_agg(x order by (x->>'paid')::numeric desc), '[]') into per from (
    select jsonb_build_object('client_id', c.id, 'name', c.name,
      'invoiced', coalesce((select sum(total) from invoices where client_id = c.id and status in ('issued','paid') and issued_on >= d0 and issued_on < d1), 0),
      'paid', coalesce((select sum(coalesce(p.paid_amount, p.amount)) from payments p join invoices i on i.id = p.invoice_id where i.client_id = c.id and p.status = 'paid' and (p.paid_at at time zone 'Asia/Jakarta')::date >= d0 and (p.paid_at at time zone 'Asia/Jakarta')::date < d1), 0),
      'outstanding', coalesce((select sum(i.total - coalesce((select sum(coalesce(p.paid_amount,p.amount)) from payments p where p.invoice_id = i.id and p.status = 'paid'),0)) from invoices i where i.client_id = c.id and i.status = 'issued'), 0),
      'overdue', coalesce((select count(*) from invoices i where i.client_id = c.id and i.status = 'issued' and i.due_on < (now() at time zone 'Asia/Jakarta')::date), 0),
      'cost', coalesce((select sum(amount) from team_costs t where t.client_id = c.id and t.spent_on >= d0 and t.spent_on < d1), 0)) x
    from clients c where not c.internal_no_fee and exists (select 1 from invoices where client_id = c.id and status in ('issued','paid'))) s;
  profit := inc - cost_all;
  select coalesce(jsonb_agg(jsonb_build_object('name', s->>'name', 'pct', (s->>'pct')::numeric, 'amount', case when profit > 0 then round(profit * (s->>'pct')::numeric / 100) else 0 end)), '[]')
    into shares from jsonb_array_elements(coalesce((select value->'shares' from app_settings where key = 'finance'), '[]')) s;
  return jsonb_build_object('period', p_period, 'from', d0, 'to', d1, 'income', inc, 'cost', cost_all, 'cost_internal_excluded', cost_int, 'profit', profit, 'shares', shares, 'clients', per,
    'internal_clients', (select count(*) from clients where internal_no_fee),
    'outstanding', coalesce((select sum(i.total - coalesce((select sum(coalesce(p.paid_amount,p.amount)) from payments p where p.invoice_id = i.id and p.status = 'paid'),0)) from invoices i join clients c on c.id = i.client_id where i.status = 'issued' and not c.internal_no_fee), 0),
    'anomalies_open', (select count(*) from finance_anomalies where status = 'open'));
end $$;

-- 5. ROUTE: approval klien → invoice; terbit → pengingat; klaim manual → baca bukti
insert into public.job_routes (event_type, job_type, delay_s) values
  ('review.approved',  'auto_invoice',        0),
  ('invoice.issued',   'schedule_reminders',  0),
  ('payment.claimed',  'read_payment_proof',  0)
on conflict do nothing;

-- 6. RLS (keuangan khusus owner; klien membaca pengingat invoice miliknya tidak perlu)
alter table public.invoice_reminders enable row level security;
alter table public.finance_anomalies enable row level security;
alter table public.team_costs enable row level security;
create policy owner_all on public.invoice_reminders for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.finance_anomalies for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.team_costs for all to authenticated using (public.is_owner()) with check (public.is_owner());
grant select, insert, update, delete on public.invoice_reminders, public.finance_anomalies, public.team_costs to authenticated;
revoke execute on function public.auto_invoice(uuid,text,text), public.reconcile_payment(uuid) from public, anon, authenticated;
grant execute on function public.confirm_payment(uuid,boolean,numeric,text), public.resolve_anomaly(uuid,text,text), public.finance_summary(text) to authenticated;
