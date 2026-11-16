\set ON_ERROR_STOP 0
\pset footer off
-- Jalankan setelah fondasi_test.sql (owner riko …0a, tim dio …a1, klien …c1)
reset role;
select 'K1 versions', string_agg(version||':'||is_active, ',' order by version) from house_style where client_id is null;
select 'K2 refs', count(*), count(*) filter (where featured) from house_refs;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'K3 tim reads style & refs', (select count(*) from house_style where client_id is null), (select count(*) from house_refs);
select 'K4 tim cannot add version'; insert into house_style(client_id,version,rules) select null,0,rules from house_style where version=2;
select 'K5 tim cannot draft', count(*) from house_style_drafts;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'K6 klien no refs/style', (select count(*) from house_refs), (select count(*) from house_style where client_id is null);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'K7 missing section'; insert into house_style(client_id,version,rules) values (null,0,'{"identity":{}}');
select 'K8 11th featured'; insert into house_refs(title,kind,why,featured) values ('Contoh kesebelas','video','Alasan cukup panjang untuk lolos cek',true);
select 'K9 why too short'; insert into house_refs(title,kind,why) values ('Contoh','video','bagus');
with x as (insert into house_style_drafts(scope,rules) values ('agency','{"a":1}') on conflict (scope) do update set rules=excluded.rules returning 1) select 'K10 draft upsert', count(*) from x;
select 'K11 restore v1 →', house_style_restore((select id from house_style where client_id is null and version=1));
reset role; select 'K12 active', version, notes from house_style where client_id is null and is_active;
