\set ON_ERROR_STOP 0
\pset footer off
-- Setelah house_style_test.sql (owner …0a, tim dio …a1 ditugaskan ke klien, klien …c1, klien lain …c2)
reset role;
select 'L1 routes', string_agg(job_type, ',' order by job_type) from job_routes where event_type in ('client.created','intake.completed','house_style.published');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'L2 tim request intake', request_intake((select id from clients limit 1)) > 0;
select 'L3 tim save profile'; select save_brand_profile((select id from clients limit 1), '{"tone":"santai","products":["Kopi susu"]}', '{"tone":true}');
select 'L4 tim reads intake', brand_profile->>'tone', status, engine from brand_intake;
select 'L5 tim adds spec v1', count(*) from (select 1) x where (select true from (select 1) y);
insert into creative_specs (client_id, kind, spec, version, weight_client, source) select id, 'client', '{"weight":{"client":70}}', 0, 70, 'manual' from clients limit 1;
insert into creative_specs (client_id, kind, spec, version, weight_client, source) select id, 'client', '{"weight":{"client":75}}', 0, 75, 'manual' from clients limit 1;
select 'L6 versions', string_agg(version||':'||is_active, ',' order by version) from creative_specs where kind='client';
select 'L8 tim cannot read ig_connections'; select count(*) from ig_connections;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'L9 klien no intake/specs', (select count(*) from brand_intake), (select count(*) from creative_specs where kind='client');
select 'L10 klien no request'; select request_intake((select id from clients limit 1));
select 'L11 klien social asset', count(*) from (select 1) x;
insert into assets (client_id, kind, url, label) select id, 'social', 'https://example.com/ig.png', 'IG' from clients limit 1;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'L12 weight bounds'; update clients set style_weight = 95;
update clients set style_weight = 80;
select 'L7 immutable (owner)'; update creative_specs set spec='{}' where kind='client' and version=1;
reset role;
select 'L13 events', string_agg(type, ',' order by id) from events where type in ('intake.requested','intake.completed','style.weight_changed','house_style.published','brand_kit.updated') and id > (select max(id)-40 from events);
select 'L14 jobs', string_agg(distinct type, ',' order by type) from jobs where type in ('run_intake','resolve_style','resolve_style_all');
-- anti-loop: perubahan kolom completeness saja tidak memicu event
select count(*) as kitn from events where type='brand_kit.updated' \gset
update brand_profiles set skipped = skipped;
select 'L15 no new kit event', (select count(*) from events where type='brand_kit.updated') = :kitn;
