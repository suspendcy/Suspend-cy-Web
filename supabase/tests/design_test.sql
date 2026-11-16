\set ON_ERROR_STOP 0
\pset footer off
reset role;
-- klien uji: paket smm + packaging
insert into client_services (client_id, service_id, qty) select id, 'p-pack', 1 from clients limit 1 on conflict do nothing;
select 'N1 readiness awal', pitch_readiness((select id from clients limit 1));
-- desain untuk 3 slot (kalender uji punya < 9 slot non-story)
insert into designs (client_id, slot_id, template, width, height, svg, status)
  select client_id, id, 'panggung', 1080, 1350, '<svg/>', 'review' from content_calendar where format <> 'story' and client_id = (select id from clients limit 1);
select 'N2 designed', pitch_readiness((select id from clients limit 1))->'feed';
select 'N3 belum siap (mockup 3D wajib)', pitch_readiness((select id from clients limit 1))->>'ready';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'N4 klien minta mockup', request_mockup((select id from clients limit 1), 'tumbler', 'dark', 'Untuk souvenir') is not null;
select 'N5 klien obj salah'; select request_mockup((select id from clients limit 1), 'pesawat');
select 'N6 klien lihat desain review (harus 0)', count(*) from designs;
reset role;
update mockup_items set status = 'review';
select 'N7 siap', pitch_readiness((select id from clients limit 1))->>'ready';
-- versi baru & putusan
insert into designs (client_id, slot_id, version, template, width, height, svg)
  select client_id, slot_id, 2, 'editorial', 1080, 1350, '<svg/>' from designs where version = 1 limit 1;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'N8 tim putuskan versi lama'; select decide_design((select id from designs where version = 1 and slot_id = (select slot_id from designs where version = 2)), 'approved');
select 'N9 revisi tanpa catatan'; select decide_design((select id from designs where version = 2), 'changes', '');
select 'N10 setujui', decide_design((select id from designs where version = 2), 'approved');
select 'N11 latest view', count(*), count(*) filter (where status='approved') from designs_latest;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'N12 klien lihat desain disetujui', count(*) from designs;
select 'N13 klien pitch_links', count(*) from pitch_links;
reset role;
-- copy disetujui memicu render
update content_calendar set copy_status = 'review' where id = (select id from content_calendar where format <> 'story' limit 1);
update content_calendar set copy_status = 'approved' where id = (select id from content_calendar where format <> 'story' limit 1);
select 'N14 events', string_agg(distinct type, ',') from events where type in ('copy.approved','mockup.requested','design.changes');
select 'N15 jobs', string_agg(distinct type, ',') from jobs where type in ('render_design','notify_mockup');
update clients set mockup_waived = true;
delete from mockup_items;
select 'N16 waived', pitch_readiness((select id from clients limit 1))->>'ready';
