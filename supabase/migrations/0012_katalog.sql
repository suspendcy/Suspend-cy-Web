-- =====================================================================
-- 0012 · KATALOG LAYANAN v2 (Nov 2026)
-- Teks katalog dalam bahasa Inggris (halaman klien berbahasa Inggris).
-- 3 paket utama (SMM, Brand Development, Performance Ads) + 6 layanan satuan.
-- Harga "mulai dari", hasil riset harga pasar agency & freelancer Indonesia, diposisikan di kelas studio
-- yang sedang bertumbuh (di atas freelancer, di bawah agency besar). Harga final tetap mengikuti proposal.
-- Layanan lama disembunyikan (bukan dihapus) karena bisa masih dipakai client_services klien lama.
-- =====================================================================
insert into public.services (id, kind, name, category, description, includes, price, unit, billing, rev_limit, needs_brief, visible, sort) values
 ('p-smm','paket','Social Media Management','Social Media',
  'End-to-end Instagram and TikTok management: from strategy and production to publishing and reporting. Your team only needs to review and approve.',
  '["Account audit & competitor research","Content strategy: content pillars, seasonal moments (Ramadan & Eid al-Fitr, Christmas & New Year, Independence Day, Harbolnas, etc.), and a content calendar","15 pieces of content per month: 5 single images, 3 carousels, 4 reels, and 3 free-format pieces on request","Caption copywriting and video scripts","Visual design aligned with your brand identity","Scheduling & automatic publishing once you approve, with posting times adjustable to your brand policy","Monthly performance report with recommendations","Minimum 3-month contract. Free product photography and on-site coverage/shoot (1 visit within the team''s home area)"]',
  3500000,'/month','bulanan',2,true,true,1),
 ('p-brand','paket','Brand Development','Branding',
  'Building a complete brand identity, from the logo to its application on packaging, merchandise, and promotional media, then introducing it through social media.',
  '["Brand research, positioning, and moodboard","Logo design (3 concept options) and brand guideline: colours, typography, and usage rules","Packaging/label design (2 variants), 3 merchandise items, and signage or billboard (1 piece), complete with 3D mockups","Social Media Management for 2 months for the brand launch","Prices exclude printing costs; an estimate will be attached to the proposal"]',
  9500000,'/project','proyek',2,true,true,2),
 ('p-ads','paket','Performance Ads','Digital Ads',
  'Results-driven Meta (Instagram & Facebook) and TikTok ads management: leads, orders, or visits, with targets agreed upfront.',
  '["Ad account audit, pixel setup, and conversion tracking","Audience research and campaign structure","4 static ad creatives + copy per month","Weekly optimisation and A/B testing","Bi-weekly performance reports and monthly review","Management fee of Rp2,000,000 or 15% of ad spend, whichever is higher; ad budget is paid directly to the platform"]',
  2000000,'/month','bulanan',2,true,true,3),
 ('s-edit','satuan','Video Editing','Video & Photo','Video editing from your footage to ready-to-post: cutting, licensed music, text, colour grading, and 9:16 format.','[]',250000,'/video (≤60 sec)','satuan',2,false,true,10),
 ('s-design','satuan','Feed & Story Content Design','Design','Social media content designed to your brand identity: feed, carousel, or story, including short in-design copy.','[]',75000,'/design','satuan',2,false,true,11),
 ('s-cc','satuan','Event Coverage & Content Creator','Video & Photo','Our creator comes to your location or event to produce photos and videos, complete with 3 ready-to-post short videos.','[]',1500000,'/session (max. 4 hours)','satuan',1,true,true,12),
 ('s-photo','satuan','Product Photography','Video & Photo','Product photos for catalogues, marketplaces, and social media, including retouching. Styled packages with props and decor are also available, priced according to theme and concept.','[]',35000,'/photo (min. 10 photos)','satuan',1,false,true,13),
 ('s-logo','satuan','Logo Design','Branding','A logo with 3 concept options, 2 revisions, and master files ready for print and digital.','[]',850000,'/project','satuan',2,true,true,14),
 ('s-compro','satuan','Company Profile','Corporate Documents','An 8–12 page company profile, written and designed for tenders, partnerships, and presentations. Available in print-ready and digital versions.','[]',1500000,'/project','satuan',2,true,true,15)
on conflict (id) do update set kind=excluded.kind, name=excluded.name, category=excluded.category, description=excluded.description, includes=excluded.includes,
  price=excluded.price, unit=excluded.unit, billing=excluded.billing, rev_limit=excluded.rev_limit, needs_brief=excluded.needs_brief, visible=true, sort=excluded.sort;
-- layanan lama: tetap ada (dipakai klien lama), tidak tampil di katalog
insert into public.services (id, kind, name, category, description, billing, unit, rev_limit, visible, sort) values
 ('p-pack','paket','Desain Packaging & Merchandise','Branding','Kini bagian dari Brand Development.','proyek','/proyek',2,false,90),
 ('p-video','paket','Video & Sinematografi','Video & Foto','Kini lewat Liputan & Content Creator + Video Editing.','proyek','/proyek',2,false,91),
 ('p-web','paket','Website','Dokumen Perusahaan','Tidak ditawarkan di katalog saat ini.','proyek','/proyek',2,false,92),
 ('s-copy','satuan','Copywriting','Media Sosial','Termasuk di Social Media Management.','satuan','/paket',2,false,93),
 ('s-3d','satuan','Desain 3D','Branding','Termasuk di Brand Development (mockup 3D).','satuan','/objek',2,false,94)
on conflict (id) do nothing;
update public.services set visible = false where id in ('p-pack','p-video','p-web','s-copy','s-3d');
