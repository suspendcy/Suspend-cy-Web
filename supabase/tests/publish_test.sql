\set ON_ERROR_STOP 0
\pset footer off
reset role;
-- persiapan: 3 slot periode 2027-04 yang sudah disetujui klien + aset final
insert into content_calendar (client_id, position, publish_at, format, title, period, status) select id, 1, now() + interval '2 days', 'feed', 'Feed P1', '2027-04', 'approved' from clients limit 1;
insert into content_calendar (client_id, position, publish_at, format, title, period, status) select id, 2, now() + interval '3 days', 'reels', 'Reels P2', '2027-04', 'approved' from clients limit 1;
insert into content_calendar (client_id, position, publish_at, format, title, period, status) select id, 3, now() + interval '4 days', 'carousel', 'Carousel P3', '2027-04', 'draft' from clients limit 1;
insert into assets (client_id, kind, storage_path, mime, label) select id, 'design', id||'/design/p1.jpg', 'image/jpeg', 'P1 final' from clients limit 1;
insert into assets (client_id, kind, storage_path, mime, label) select id, 'video', id||'/video/p2.mp4', 'video/mp4', 'P2 final' from clients limit 1;
insert into assets (kind, storage_path, mime, label) values ('design', 'agency/x.jpg', 'image/jpeg', 'aset agensi');
-- P1: lint memblokir (caption kosong, jam lewat)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P1 blocked', r->>'status', jsonb_array_length(r->'checks') >= 2 from (select final_check((select id from content_calendar where title='Feed P1'), 'approved', null, 'umum', '', '[]', now() - interval '1 hour') r) x;
-- P2: klien tidak boleh cek akhir; aset milik pihak lain ditolak
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P2 klien (tidak boleh)'; select final_check((select id from content_calendar where title='Feed P1'), 'approved');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P2 aset asing', r->>'status' from (select final_check((select id from content_calendar where title='Feed P1'), 'approved', null, 'umum', 'Halo #kopi', jsonb_build_array(jsonb_build_object('asset_id',(select id from assets where label='aset agensi'),'type','image')), now() + interval '1 day') r) x;
-- P3: lolos → terjadwal mode manual (belum ada sambungan Facebook Page)
select 'P3 jadwal', r->>'status', r->>'mode' from (select final_check((select id from content_calendar where title='Feed P1'), 'approved', 'Siap', 'umum', 'Pagi ini kami seduh yang baru. Mampir ya! #kopi #pagi', jsonb_build_array(jsonb_build_object('asset_id',(select id from assets where label='P1 final'),'type','image')), now() + interval '1 day') r) x;
reset role;
select 'P3 slot', status, publish_status, publish_mode, publish_version, final_gate_id is not null from content_calendar where title='Feed P1';
select 'P3 job', count(*), bool_and(abs(extract(epoch from run_after - (select publish_at from content_calendar where title='Feed P1'))) < 1) from jobs where type='publish_slot' and status='queued' and payload->>'slot_id' = (select id::text from content_calendar where title='Feed P1');
select 'P3 log', step, ok from publish_logs where slot_id=(select id from content_calendar where title='Feed P1') order by id;
select 'P3 gerbang', gate, status from review_gates where target_type='slot' and target_id=(select id from content_calendar where title='Feed P1');
-- P4: sambungan Facebook Page → mode auto; info tanpa token
insert into ig_connections (client_id, ig_user_id, username, access_token, via, page_id, page_name, can_publish) select id, '178414', 'kopisenja', 'RAHASIA', 'facebook_page', '1001', 'Kopi Senja', true from clients limit 1
  on conflict (client_id) do update set via='facebook_page', can_publish=true, access_token='RAHASIA', page_name='Kopi Senja';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P4 info klien', connected, via, page_name, can_publish from ig_connection_info((select id from clients limit 1));
select 'P4 token (tidak boleh)'; select access_token from ig_connections;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P4 reels auto', r->>'status', r->>'mode' from (select final_check((select id from content_calendar where title='Reels P2'), 'approved', null, 'umum', 'Cara kami menyeduh v60 #kopi', jsonb_build_array(jsonb_build_object('asset_id',(select id from assets where label='P2 final'),'type','video')), now() + interval '2 days') r) x;
-- P5: jadwal ulang → versi naik, job lama batal
select 'P5 ulang', publish_action((select id from content_calendar where title='Reels P2'), 'reschedule', now() + interval '5 days')->>'publish_status';
select 'P5 ulang lewat (tidak boleh)'; select publish_action((select id from content_calendar where title='Reels P2'), 'reschedule', now());
reset role;
select 'P5 versi & job', (select publish_version from content_calendar where title='Reels P2'), string_agg(status || ':' || (payload->>'version'), ',' order by created_at) from jobs where type='publish_slot' and payload->>'slot_id'=(select id::text from content_calendar where title='Reels P2');
-- P6: revisi di cek akhir → slot revise, item, event, job batal
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P6 revisi', final_check((select id from content_calendar where title='Reels P2'), 'revise', 'Musik terlalu keras di detik 3', 'video')->>'status';
reset role;
select 'P6 hasil', status, publish_status, (select count(*) from review_items where slot_id=c.id and target='video'), (select count(*) from events where type='revision.route'),
  (select count(*) from jobs where type='publish_slot' and payload->>'slot_id'=c.id::text and status='queued') from content_calendar c where title='Reels P2';
-- P7: testimoni sebelum bukti bayar ditolak
insert into invoices (client_id, title, items, period, status) select id, 'Retainer April', '[{"name":"SMM","qty":1,"price":1500000}]', '2027-04', 'issued' from clients limit 1;
insert into payments (invoice_id, provider, amount, status) select id, 'manual', total, 'pending' from invoices where period='2027-04';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P7 slot sebelum bukti', count(*) from testimonial_slot((select id from clients limit 1));
select 'P7 kirim sebelum bukti (tidak boleh)'; select submit_testimonial((select id from clients limit 1), (select id from invoices where period='2027-04'), 'Rina', 'Owner', 'Timnya cepat tanggap dan rapi sekali', 5, 'named');
reset role;
update payments set claimed_at = now() where invoice_id=(select id from invoices where period='2027-04');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P7 slot', invoice_number is not null, period, testimonial_id is null, project_done from testimonial_slot((select id from clients limit 1));
select 'P7 kirim', r->>'status', r->>'project_done' from (select submit_testimonial((select id from clients limit 1), (select id from invoices where period='2027-04'), 'Rina Kartika', 'Owner, Kopi Senja', 'Timnya cepat tanggap dan feed kami jadi jauh lebih rapi', 5, 'anon', array['Komunikasi cepat']) r) x;
set role anon; select 'P7 publik belum', count(*) from testimonials_public; select 'P7 anon tabel (tidak boleh)'; select count(*) from testimonials;
reset role;
select 'P7 notif tim', count(*) from notifications where kind='testimonial.new';
-- P8: tim tidak boleh moderasi; tandai manual butuh tautan IG
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P8 tim moderasi (tidak boleh)'; select moderate_testimonial((select id from testimonials where invoice_id=(select id from invoices where period='2027-04')), 'hide');
select 'P8 tautan salah (tidak boleh)'; select publish_action((select id from content_calendar where title='Feed P1'), 'manual', null, 'https://evil.example/p');
select 'P8 tayang manual', publish_action((select id from content_calendar where title='Feed P1'), 'manual', null, 'https://www.instagram.com/p/ABC123/')->>'publish_status';
reset role;
select 'P8 periode belum selesai', count(*) from period_completions where period='2027-04';
-- P9: slot lain dibatalkan / tayang → periode selesai → testimoni tampil (nama disamarkan)
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P9 batal reels', publish_action((select id from content_calendar where title='Reels P2'), 'cancel')->>'publish_status';
reset role;
update content_calendar set status='published', publish_status='published', permalink='https://www.instagram.com/p/C3/', published_at=now() where title='Carousel P3';
select 'P9 periode', source from period_completions where period='2027-04';
select 'P9 notif', (select count(*) from notifications where kind='period.done'), (select count(*) from notifications where kind='slot.published'), (select count(*) from notifications where kind='testimonial.shown');
set role anon; select 'P9 publik', display_name, display_role, rating from testimonials_public;
-- P10: klien menarik izin, memberi lagi; owner sembunyikan
reset role; set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P10 tarik', set_testimonial_consent((select id from testimonials where invoice_id=(select id from invoices where period='2027-04')), 'private');
set role anon; select 'P10 publik kosong', count(*) from testimonials_public;
reset role; set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P10 izinkan lagi', set_testimonial_consent((select id from testimonials where invoice_id=(select id from invoices where period='2027-04')), 'named');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'P10 owner sembunyikan', moderate_testimonial((select id from testimonials where invoice_id=(select id from invoices where period='2027-04')), 'hide', 'menyebut nama karyawan');
set role anon; select 'P10 publik', count(*) from testimonials_public;
-- P11: log terbaca tim yang ditugaskan, bukan klien
reset role; set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select 'P11 log klien', count(*) from publish_logs;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select 'P11 log tim', count(*) > 0 from publish_logs;
-- P12: owner menutup periode tanpa jadwal tayang
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select 'P12 owner selesai', owner_complete_period((select id from clients limit 1), '2027-05');
reset role;
select 'P12', source from period_completions where period='2027-05';
