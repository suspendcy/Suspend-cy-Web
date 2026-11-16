\set ON_ERROR_STOP 0
\pset footer off
-- Jalankan setelah fondasi_test.sql (memakai klien "Kopi Senja", owner riko, klien c1, tim dio)
reset role; set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into invoices(client_id,title,items,status) select id,'Pelunasan','[{"name":"SMM","qty":1,"price":1000000}]','draft' from clients;
update invoices set status='issued' where title='Pelunasan';
reset role;
insert into payments(id,invoice_id,provider,amount,status) select 'aaaaaaaa-0000-0000-0000-000000000001',id,'manual',total,'pending' from invoices where title='Pelunasan';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into assets(id,client_id,kind,url,label) select 'bbbbbbbb-0000-0000-0000-000000000001',id,'proof','https://example.com/bukti.jpg','bukti' from clients;
select 'I1 klien claim', claim_payment('aaaaaaaa-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001');
select 'I2 klien cannot decide'; select decide_payment('aaaaaaaa-0000-0000-0000-000000000001', true);
select 'I3 klien cannot read settings', count(*) from app_settings;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select 'I4 other klien claim denied'; select claim_payment('aaaaaaaa-0000-0000-0000-000000000001', null);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'I5 reject needs note'; select decide_payment('aaaaaaaa-0000-0000-0000-000000000001', false, '');
select 'I6 owner marks paid', decide_payment('aaaaaaaa-0000-0000-0000-000000000001', true, 'cek mutasi BCA');
select 'I7 invoice paid', status from invoices where title='Pelunasan';
select 'I8 twice'; select decide_payment('aaaaaaaa-0000-0000-0000-000000000001', true);
reset role; select 'I9 jobs', string_agg(distinct type, ',' order by type) from jobs where type in ('notify_owner_payment','release_final_files','send_receipt');
-- meetings
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into meetings(client_id,mode,starts_at,ends_at) select id,'online','2026-12-01 10:00+07','2026-12-01 10:45+07' from clients;
select 'J1 tim scheduled', count(*) from meetings;
update meetings set starts_at='2026-12-02 10:00+07', ends_at='2026-12-02 10:45+07';
update meetings set status='cancelled';
reset role; select 'J2 meeting jobs', string_agg(type, ',' order by created_at) from jobs where type in ('schedule_meeting','cancel_meeting');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'J3 klien sees meeting', count(*) from meetings; select 'J4 klien no wa_outbox', count(*) from wa_outbox;
reset role;
