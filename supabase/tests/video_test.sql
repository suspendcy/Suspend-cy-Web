\set ON_ERROR_STOP 0
\pset footer off
reset role;
select 'V1 tanpa footage'; select request_video_edit((select id from content_calendar where format='reels' limit 1));
insert into assets (client_id, kind, label, storage_path, mime) select client_id, 'footage', 'take1.mp4', client_id||'/footage/x/take1.mp4', 'video/mp4' from content_calendar where format='reels' limit 1;
insert into slot_footage (client_id, slot_id, asset_id) select c.client_id, c.id, a.id from content_calendar c, assets a where c.format='reels' and a.label='take1.mp4' limit 1;
select 'V2 event footage', count(*) from events where type='footage.added';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'V3 tim minta edit', request_video_edit((select slot_id from slot_footage limit 1), null) is not null;
select 'V4 dobel saat antre'; select request_video_edit((select slot_id from slot_footage limit 1));
select 'V5 tim tidak bisa claim'; select claim_video_edit('x');
reset role;
select 'V6 claim', status, worker, attempts from claim_video_edit('studio-pc');
select 'V7 claim kosong', count(*) from claim_video_edit('studio-pc');
update video_edits set status='review', edl='{"segments":[{"v":{"clip":"a","in":0,"out":2}}]}' where status='processing';
select 'V8 event rendered', count(*) from events where type='video.rendered';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'V9 revisi tanpa catatan'; select decide_video((select id from video_edits limit 1), 'changes', '');
select 'V10 minta revisi', decide_video((select id from video_edits limit 1), 'changes', 'Hook kurang cepat, potong 1 detik');
select 'V11 revisi EDL kosong'; select request_video_edit((select slot_id from slot_footage limit 1), 'x', '{"segments":[]}');
select 'V12 revisi EDL', request_video_edit((select slot_id from slot_footage limit 1), 'potong hook', '{"segments":[{"v":{"clip":"a","in":0.5,"out":2}}]}') is not null;
select 'V13 versi & mode', string_agg(version||':'||mode||':'||status, ',' order by version) from video_edits;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'V14 klien lihat video (belum approved → 0)', count(*) from video_edits;
select 'V15 klien lihat footage', count(*) from slot_footage;
reset role;
update video_edits set status='processing', started_at=now()-interval '1 hour' where version=2;
select 'V16 requeue', requeue_stuck_video(), (select status from video_edits where version=2);
select 'V17 jobs', string_agg(distinct type, ',') from jobs where type in ('auto_video_edit','notify_video');
