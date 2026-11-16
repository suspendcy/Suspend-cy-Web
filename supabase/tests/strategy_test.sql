\set ON_ERROR_STOP 0
\pset footer off
reset role;
insert into client_services (client_id, service_id, qty) select id, 'p-smm', 1 from clients on conflict do nothing;
select 'M1 quota', client_quota((select id from clients limit 1));
update clients set quota_override='{"reels":6}';
select 'M2 quota override', client_quota((select id from clients limit 1))->>'reels';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'M3 tim request strategy', request_strategy((select id from clients limit 1), '2026-12') > 0;
select 'M4 bad period'; select request_strategy((select id from clients limit 1), '2026-13');
insert into strategies (client_id, period, plan, quota) select id, '2026-12', '{"slots":[{"publish_at":"2026-12-01T04:00:00Z","format":"reels","pillar":"Menu","week":1,"theme":"Menu andalan","objective":"Bikin lapar","time":"11:00","title":"Reels 1"},{"publish_at":"2026-12-03T04:00:00Z","format":"carousel","pillar":"Edukasi","week":1}]}', '{}' from clients limit 1;
select 'M5 tim strategy rows', count(*) from strategies;
select 'M6 apply', apply_strategy((select id from strategies));
select 'M7 slots', count(*), string_agg(format||':'||coalesce(theme,'-'), ',') from content_calendar where period='2026-12';
select 'M8 save copy (tim)', save_slot_copy((select id from content_calendar where format='reels' and period='2026-12'), '{"hook":"Kopi susu aren?","caption":"Isi caption cukup panjang untuk uji."}', 'rules', true);
select 'M9 gate', status, gate from review_gates where target_type='slot' and gate='internal_qc';
select 'M10 decide changes no note'; select decide_copy((select id from content_calendar where format='reels' and period='2026-12'), 'changes_requested', '');
select 'M11 decide approve', decide_copy((select id from content_calendar where format='reels' and period='2026-12'), 'approved', null);
select 'M12 slot', copy_status, status, copy_version from content_calendar where format='reels' and period='2026-12';
select 'M13 history', count(*) from content_copies;
select 'M14 reapply keeps approved', apply_strategy((select id from strategies));
select 'M14b slots', count(*) from content_calendar where period='2026-12';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'M15 klien no strategy/samples', (select count(*) from strategies), (select count(*) from writing_samples);
select 'M16 klien cannot save copy'; select save_slot_copy((select id from content_calendar limit 1), '{"caption":"halo dunia panjang"}', 'manual', true);
select 'M17 klien sees ready slot', count(*) from content_calendar where period='2026-12';
reset role;
select 'M18 events', string_agg(distinct type, ',') from events where type in ('strategy.requested','strategy.approved','spec.resolved');
