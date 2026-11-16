\set ON_ERROR_STOP 0
\pset footer off
create function pg_temp.as_user(u text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub',u,false); end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','riko@x.id'),('00000000-0000-0000-0000-0000000000a1','dio@x.id'),('00000000-0000-0000-0000-0000000000c2','lain@x.id');
update profiles set role='owner' where email='riko@x.id'; update profiles set role='tim', job_role='gd' where email='dio@x.id';
-- 1 pendaftaran anon
set role anon; select pg_temp.as_user('');
select 'A1 bad email'; select * from submit_registration('{"pic_name":"Rina","brand":"Kopi Senja","email":"x","whatsapp":"081234567890","intake_path":"online","services":["p-smm"]}');
select 'A2 footage+paket rejected'; select * from submit_registration('{"pic_name":"Rina","brand":"Kopi Senja","email":"rina@kopi.id","whatsapp":"081234567890","intake_path":"footage","services":["p-smm"]}');
select 'A3 ok', (submit_registration('{"pic_name":"Rina","brand":"Kopi Senja","email":"rina@kopi.id","whatsapp":"081234567890","business_type":"Kuliner","intake_path":"online","services":["p-smm","s-edit"]}'))->>'ref' like 'SPC-%';
select 'A4 anon cannot read registrations'; select count(*) from registrations;
reset role;
select 'A5 jobs queued', string_agg(type,',' order by type) from jobs;
-- 2 worker
select 'A6 claim', count(*) from claim_jobs('w1',10);
select 'A7 claim again (locked)', count(*) from claim_jobs('w2',10);
select 'A8 import', import_registration((select id from registrations limit 1)) is not null;
select complete_job(id, '{"ok":true}') from jobs where type='import_registration';
select fail_job(id, 'SMTP down') from jobs where type='send_registration_ack';
select 'A9 failed backoff', status, attempts, run_after > now() + interval '20 seconds' from jobs where type='send_registration_ack';
update jobs set attempts=max_attempts where type='send_registration_ack'; select fail_job(id,'SMTP down lagi') from jobs where type='send_registration_ack';
select 'A10 dead', status from jobs where type='send_registration_ack';
select 'A11 client.created jobs', string_agg(type,',' order by type) from jobs where event_id=(select max(id) from events where type='client.created');
select 'A12 logs', count(*) from job_logs;
-- 3 klien login (magic link) auto-link
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000c1','RINA@kopi.id');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'B1 klien sees own client', count(*) from clients;
select 'B2 klien sees progress', name, status, brand_completeness from client_progress;
select 'B3 klien update brand palette', 1; update brand_profiles set palette='{"primary":"#6B3E26","secondary":"#C8A27A"}', grading='{"preset":"warm"}';
select 'B4 completeness', completeness from brand_profiles;
select 'B5 bad color'; update brand_profiles set palette='{"primary":"merah"}';
select 'B6 klien add reference asset'; insert into assets(client_id,kind,url,label) select id,'reference','https://youtube.com/x','Video ref' from clients;
select 'B7 klien cannot add final'; insert into assets(client_id,kind,url) select id,'final','https://x.io/f' from clients;
select 'B8 klien no jobs/ai/registrations', (select count(*) from jobs),(select count(*) from ai_runs),(select count(*) from registrations);
select 'B9 klien cannot change status'; update clients set status='active'; select status from clients;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select 'B10 other klien sees nothing', (select count(*) from clients),(select count(*) from brand_profiles),(select count(*) from assets);
-- 4 owner tasks/stage, tim
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into tasks(client_id,title,step,assignee,status) select id,'Lead masuk',0,'00000000-0000-0000-0000-0000000000a1','todo' from clients;
insert into tasks(client_id,title,step,assignee,status) select id,'Siapkan moodboard',0,null,'todo' from clients;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'C1 tim sees own task only', count(*) from tasks; select 'C2 tim sees client', count(*) from clients; select 'C3 tim no contacts/invoices', (select count(*) from client_contacts),(select count(*) from invoices);
update tasks set status='done';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'C4 stage not yet', stage from clients;
update tasks set status='done' where title='Siapkan moodboard';
select 'C5 stage advanced', stage from clients; select 'C6 stage event', count(*) from events where type='stage.completed';
-- 5 invoices & payments
insert into invoices(client_id,title,items,tax_mode,status) select id,'DP 50%','[{"name":"SMM","qty":1,"price":3250000}]','excl','draft' from clients;
select 'D1 totals', subtotal, ppn, total, number from invoices;
update invoices set status='issued'; select 'D2 issued', number, due_on-issued_on from invoices;
insert into payments(invoice_id,provider,provider_ref,amount,status) select id,'dummy','DUMMY-1',total,'paid' from invoices;
select 'D3 invoice paid', status, paid_at is not null from invoices; select 'D4 paid event jobs', string_agg(type,',') from jobs where event_id=(select max(id) from events where type='invoice.paid');
update clients set internal_no_fee=true; select 'D5 internal no invoice'; insert into invoices(client_id,title,items) select id,'x','[]' from clients; update clients set internal_no_fee=false;
-- 6 house style versions
insert into house_style(client_id,version,rules) select id,0,'{"tone":"santai"}' from clients;
insert into house_style(client_id,version,rules) select id,0,'{"tone":"santai, lebih formal"}' from clients;
select 'E1 versions', string_agg(version||':'||is_active,',' order by version) from house_style where client_id is not null;
select 'E2 immutable'; update house_style set rules='{}' where version=1 and client_id is not null;
-- 7 review gate
insert into review_gates(client_id,target_type,target_id,gate) select id,'stage',id,'client_review' from clients;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'F1 klien decide no note'; select decide_gate((select id from review_gates),'changes_requested','');
select 'F2 klien decide', decide_gate((select id from review_gates),'changes_requested','Logo kurang besar');
reset role; select 'F3 revision job', count(*) from jobs where type='create_revision_task';
-- 8 retry permission
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1'); select 'G1 klien retry denied'; select retry_job((select id from jobs limit 1));
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a'); select 'G2 owner retry', retry_job(id) from jobs where status='dead';
select 'G3 owner set_user_role self'; select set_user_role('00000000-0000-0000-0000-00000000000a','tim');
reset role; select 'G4 retried status', status, attempts from jobs where type='send_registration_ack';
set role anon; select 'H1 anon services', count(*) from services; select 'H2 anon jobs'; select count(*) from jobs;
