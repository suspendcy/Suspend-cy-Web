-- Data awal katalog layanan: lihat migrations/0012_katalog.sql (harga "mulai dari", bisa diubah owner).


insert into public.job_routes (event_type, job_type, delay_s) values
 ('registration.submitted','send_registration_ack',0),
 ('registration.submitted','notify_owner_new_lead',0),
 ('registration.submitted','import_registration',0),
 ('client.created','create_lead_tasks',0),
 ('client.created','request_brand_kit',60),
 ('brand_kit.updated','refresh_previews',30),
 ('task.done','log_progress',0),
 ('stage.completed','advance_workflow',0),
 ('review.changes_requested','create_revision_task',0),
 ('review.approved','advance_workflow',0),
 ('invoice.paid','release_final_files',0),
 ('invoice.paid','send_receipt',0)
on conflict do nothing;

-- Gaya agensi versi 1 (contoh aturan; ubah di dashboard → buat versi baru)
insert into public.house_style (client_id, version, rules, notes) values
 (null, 1, '{"bahasa":"Indonesia natural, hangat, spesifik","hindari":["klaim berlebihan","kata generik seperti terbaik/nomor satu tanpa bukti"],"cta":["Simpan","Kirim ke teman","Chat kami"],"layout":"Satu ide per slide, teks maksimal 12 kata per slide"}', 'Versi awal')
on conflict do nothing;

-- Setelah Riko & Jossie login pertama kali (magic link), jadikan owner:
--   update public.profiles set role = 'owner' where email in ('email-riko@…','email-jossie@…');
