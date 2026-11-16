\set ON_ERROR_STOP 0
\pset footer off
reset role;
select 'F0 layanan', string_agg(service_id||':'||coalesce(price::text,'null'),',') from client_services cs left join services s on s.id=cs.service_id where cs.client_id=(select id from clients limit 1);
update client_services set price = 1500000 where client_id=(select id from clients limit 1);
-- F1: approval klien (review.approved feed) → auto_invoice
select 'F1 auto invoice', auto_invoice((select id from clients limit 1), '2027-02', 'Klien menyetujui feed 2027-02') is not null;
select 'F1 status', status, number is not null, source, total, due_on - issued_on from invoices where period='2027-02';
select 'F1 dobel periode sama', auto_invoice((select id from clients limit 1), '2027-02', 'x') = (select id from invoices where period='2027-02');
select 'F1 event & notif', (select count(*) from events where type='invoice.issued'), (select count(*) from notifications where kind='invoice.issued' and audience='client');
-- F2: internal tanpa fee
insert into clients (name, internal_no_fee) values ('Pantas Internal', true);
select 'F2 internal', auto_invoice((select id from clients where name='Pantas Internal'), '2027-02', 'x') is null;
-- F3: pembayaran kurang
insert into payments (invoice_id, provider, provider_ref, amount, status) select id, 'xendit', 'X-1', total, 'pending' from invoices where period='2027-02';
update payments set status='paid', paid_amount = amount - 50000, paid_at=now() where provider_ref='X-1';
select 'F3 kurang bayar', (select status from invoices where period='2027-02'), (select string_agg(kind,',') from finance_anomalies);
-- F4: pelunasan sisa → lunas, event invoice.paid
insert into payments (invoice_id, provider, provider_ref, amount, status, paid_amount, paid_at) select id, 'xendit', 'X-2', 50000, 'paid', 50000, now() from invoices where period='2027-02';
select 'F4 lunas', status, paid_at is not null, (select count(*) from events where type='invoice.paid') from invoices where period='2027-02';
-- F5: dobel
insert into payments (invoice_id, provider, provider_ref, amount, status, paid_amount, paid_at) select id, 'midtrans', 'M-9', total, 'paid', total, now() from invoices where period='2027-02';
select 'F5 dobel', string_agg(kind,',' order by kind) from finance_anomalies;
-- F6: telat + manual + bukti beda
select 'F6 auto invoice 2', auto_invoice((select id from clients limit 1), '2027-03', 'x') is not null;
update invoices set due_on = current_date - 5 where period='2027-03';
insert into payments (invoice_id, provider, provider_ref, amount, status, proof_read) select id, 'manual', 'MAN-1', total, 'pending', jsonb_build_object('engine','ai','amount', total - 1000) from invoices where period='2027-03';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'F6 tim konfirmasi (tidak boleh)'; select confirm_payment((select id from payments where provider_ref='MAN-1'), true);
select 'F6 tim summary (tidak boleh)'; select finance_summary('2027');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'F6 owner konfirmasi', confirm_payment((select id from payments where provider_ref='MAN-1'), true, (select total from invoices where period='2027-03'));
reset role;
select 'F6 anomali', string_agg(kind,',' order by kind) from finance_anomalies where invoice_id=(select id from invoices where period='2027-03');
select 'F6 invoice lunas', status from invoices where period='2027-03';
-- F7: biaya tim & ringkasan
insert into team_costs (kind, payee, amount, client_id) values ('freelance','Editor lepas',300000,(select id from clients limit 1)),('tools','Canva Pro',150000,null),('fee_proyek','Fotografer',200000,(select id from clients where name='Pantas Internal'));
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'F7 ringkasan', s->>'income' as masuk, s->>'cost' as biaya, s->>'cost_internal_excluded' as internal, s->>'profit' as laba, jsonb_path_query_array(s,'$.shares[*].amount') as bagi, jsonb_array_length(s->'clients') as klien, s->>'anomalies_open' as anomali
  from (select finance_summary(to_char(now(),'YYYY')) s) x;
select 'F8 selesaikan', resolve_anomaly((select id from finance_anomalies where kind='duplicate'), 'resolved', 'Dialihkan ke invoice berikutnya');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'F9 klien lihat anomali/biaya (0)', (select count(*) from finance_anomalies), (select count(*) from team_costs);
reset role;
select 'F10 jobs', string_agg(distinct type, ',') from jobs where type in ('schedule_reminders','auto_invoice','read_payment_proof','release_final_files');
