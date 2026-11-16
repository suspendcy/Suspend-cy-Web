# Suspend-cy Studio Ops — Tahap 1: Fondasi

Aplikasi agensi Suspend-cy (Pantas Group) dengan backend nyata: **Next.js 14 (App Router) + Supabase** (Postgres, Auth, Storage, RLS).
Tahap ini memindahkan prototipe dashboard ke aplikasi sungguhan: login & peran, database, pendaftaran klien, portal brand kit, dan orchestrator job. **Belum ada logika AI** (tabel `ai_runs` sudah siap mencatat).

| Bagian | Status |
|---|---|
| Auth magic link + peran owner / tim / klien | Nyata |
| Skema database + RLS (klien hanya melihat datanya sendiri) | Nyata, diuji di Postgres 16 |
| Pendaftaran klien 4 langkah + verifikasi kode | Nyata. Kode dikirim lewat email (gratis); mode `dummy` untuk uji |
| Portal klien: progres, review, tagihan, brand kit (upload) | Nyata |
| Orchestrator job (event → job, retry, log) | Nyata |
| Email | **Gratis lewat SMTP** Gmail/Hostinger (atau Resend). Kosong = simulasi |
| Pembayaran | **QRIS manual gratis**: klien scan & unggah bukti, owner tandai lunas di Keuangan. Gateway dummy & kerangka Xendit/Midtrans/Tripay tetap ada |
| WhatsApp | **Antrean wa.me gratis**: pesan disiapkan otomatis, tim menekan "Buka WhatsApp & kirim" di Dashboard |
| Jadwal & kalender | Jadwal pitching di detail klien → Google Calendar + Meet (gratis, opsional) atau undangan .ics di email |
| Kalender, Tim, Keuangan, Strategi di dashboard | Halaman disiapkan (menu sidebar utuh), data menyusul tahap berikutnya |

---

## 1. Menjalankan

```bash
npm install
cp .env.example .env.local        # isi URL & anon key Supabase, service role (server saja), CRON_SECRET
npx supabase link --project-ref <ref>
# Cara termudah: GitHub → Actions → "Supabase · terapkan migrasi" (mode check, lalu apply). Lihat bagian "Menerapkan migrasi" di bawah.
npx supabase db push              # menjalankan supabase/migrations/0001–0012
psql "$SUPABASE_DB_URL" -f supabase/seed.sql -f supabase/seed_house_style.sql   # layanan, orchestrator, House Style v2 + galeri
npm run refs:upload                # gambar galeri referensi → bucket assets/agency/refs (pakai service role di komputer sendiri)
npm run dev
```

Setelah Riko & Jossie masuk pertama kali (lewat /masuk), jadikan owner sekali saja di SQL Editor:

```sql
update public.profiles set role = 'owner' where email in ('email-riko@…', 'email-jossie@…');
```

Selanjutnya peran diatur dari **Dashboard → Pengaturan → Pengguna & peran**.

**Supabase Auth:** di Authentication → URL Configuration, tambahkan `https://domain-anda/auth/callback` ke Redirect URLs.

**Worker orchestrator:** jalankan `supabase/cron.sql` (pg_cron tiap menit memanggil `/api/jobs/run`). Selain itu setiap API yang memicu event langsung menjalankan antrean, dan owner bisa menekan "Jalankan antrean sekarang" di Pengaturan → Otomasi.

**Uji database lokal:** `TEST_DB_URL=postgres://… npm run db:test` (memakai stub auth, tanpa Supabase). Semua skenario (A1–H2, K, L, M) lulus; baris `ERROR` di output adalah penolakan yang memang diharapkan.

**Hosting:** lihat bagian 6 (butuh hosting yang menjalankan Node.js; domain Hostinger tinggal diarahkan ke sana).

---

## 2. Struktur folder

```
suspendcy-app/
├─ supabase/
│  ├─ migrations/0001_fondasi.sql   skema, fungsi, trigger event, RLS
│  ├─ migrations/0002_storage.sql   bucket privat "assets" + policy per peran
│  ├─ migrations/0003_gratis.sql    QRIS manual, antrean WA, jadwal meeting, email anti-dobel
│  ├─ migrations/0004_house_style.sql  House Style berversi, draf kerja, galeri referensi
│  ├─ migrations/0005_intake_style.sql Intake (brand_intake), Creative Spec per klien, Instagram, pemicu otomatis
│  ├─ seed_house_style.sql          draf awal A–E + 18 referensi (10 unggulan)
│  ├─ seed-refs/                    cuplikan gambar referensi untuk galeri
│  ├─ seed.sql                      layanan, aturan event→job, house style v1
│  ├─ cron.sql                      jadwal worker (pg_cron + pg_net)
│  └─ tests/                        auth_stub.sql, fondasi_test.sql, gratis_test.sql, house_style_test.sql
├─ src/
│  ├─ middleware.ts                 segarkan sesi, tutup /dashboard & /portal
│  ├─ lib/
│  │  ├─ supabase/ server.ts · browser.ts · admin.ts (service role, server-only)
│  │  ├─ auth.ts                    getMe, requireRole (halaman), apiRole (API)
│  │  ├─ http.ts                    pembungkus route + pemetaan error Postgres
│  │  ├─ validation.ts              validasi pendaftaran & brand kit (pesan ramah)
│  │  ├─ email.ts                   SMTP (gratis) / Resend / dummy
│  │  ├─ wa.ts                      tautan wa.me
│  │  ├─ calendar.ts                Google Calendar + Meet, atau file .ics
│  │  ├─ agents/                    brand-profile, intake-rules, intake (aturan + AI), llm (Anthropic opsional, log ai_runs), style-resolver, resolve
│  │  ├─ integrations/instagram.ts  OAuth Instagram Graph API + snapshot
│  │  ├─ house-style/               schema.json (form terpandu), default.json (draf awal), refs.json, index.ts (validasi & brief agen)
│  │  ├─ format.ts                  rupiah, tanggal WIB, 16 tahap alur
│  │  ├─ verify/otp.ts              kode verifikasi via email (atau dummy)
│  │  ├─ payments/ provider.ts · manual.ts · dummy.ts
│  │  └─ orchestrator/ types.ts · handlers.ts · runner.ts · kick.ts
│  ├─ components/                   PublicHeader, SideNav, TaskStatus, ClientActions, OwnerActions, PaymentClient, WaOutbox, Meetings, Placeholder
│  └─ app/
│     ├─ page.tsx                   landing publik (layanan + testimoni disetujui)
│     ├─ daftar/                    formulir 4 langkah + verifikasi
│     ├─ masuk/                     magic link
│     ├─ auth/callback/             tukar kode → sesi → arahkan sesuai peran
│     ├─ portal/                    daftar proyek klien
│     │  └─ [clientId]/             progres, review, tagihan · brand-kit/
│     ├─ bayar/[paymentId]/         halaman bayar QRIS manual + unggah bukti
│     ├─ bayar/dummy/[paymentId]/   halaman gateway simulasi
│     ├─ dashboard/                 tema gelap, sidebar sama dengan prototipe
│     │  ├─ page.tsx · tugas · kalender · klien · klien/[id] · tim · keuangan · strategi
│     │  └─ pengaturan/ · otomasi/ · pengguna/ · pembayaran/ · house-style/
│     └─ api/                       lihat daftar endpoint
├─ .env.example · next.config.mjs · tsconfig.json · vercel.json · package.json
```

---

## 3. Skema database (ringkas)

| Tabel | Isi | Akses |
|---|---|---|
| `profiles` | peran owner / tim / klien, aktif | diri sendiri; owner semua |
| `services` | paket & layanan satuan (harga boleh kosong), batas revisi | publik baca |
| `clients` | brand, jenis usaha, status, tahap 0–15, jalur masuk, `internal_no_fee` | owner; tim (yang ditugaskan); klien (miliknya) |
| `client_contacts` | PIC, email (tujuan file final), WhatsApp | owner & klien sendiri |
| `client_members` | akun login ↔ klien (tersambung otomatis lewat email) | |
| `client_services` | layanan yang dipesan | |
| `registrations` | formulir mentah, status, kode verifikasi ter-hash | owner saja (anon hanya lewat RPC) |
| `assets` | logo, ikon, referensi, footage, desain, **final**, bukti | klien tidak bisa membaca `final` |
| `brand_profiles` | logo teks/file, palet, grading, tipografi, suara, `completeness` otomatis | klien boleh ubah miliknya |
| `house_style` | aturan gaya **berversi** (versi lama terkunci) | owner & tim |
| `content_calendar` | slot konten | klien tidak melihat draf |
| `creative_specs` | brief kreatif per slot, mengunci versi house style | owner & tim |
| `tasks` | tugas per tahap, status todo→doing→qc→client→rev→done | tim hanya miliknya |
| `review_gates` | QC internal, review klien, final; ronde & batas revisi | klien memutuskan gate miliknya |
| `invoices` | nomor INV/SPC/YYYY/MM/NNNN, item, PPN, jatuh tempo | klien hanya yang terbit; klien internal ditolak |
| `payments` | provider, ref, status, payload webhook | |
| `testimonials` | rating, kutipan, izin tampil, status | publik hanya `approved` |
| `ai_runs` | model, token, biaya, latensi per panggilan AI | owner |
| `app_settings` | QRIS, info rekening, catatan bayar | owner |
| `wa_outbox` | pesan WA siap kirim (wa.me) | owner; tim untuk klien yang ditugaskan |
| `meetings` | jadwal pitching/meeting, tautan Meet, id acara kalender | owner, tim; klien baca miliknya |
| `sent_mails` | kunci anti-email-dobel | owner |
| `house_style` (+ title, schema_version) | dokumen A–E berversi; versi lama terkunci | owner tulis; tim baca |
| `house_style_drafts` | draf kerja editor (tersimpan otomatis) | owner |
| `house_refs` | galeri referensi bertag (jenis, peran, lini, mood, produk, agen) + "kenapa ini bagus"; unggulan maks 10 | owner tulis; tim baca |
| `events` · `job_routes` · `jobs` · `job_logs` | orchestrator | owner |

---

## 4. Daftar endpoint

Semua endpoint memeriksa peran **dan** dibatasi RLS di database (pertahanan berlapis).

| Metode & path | Siapa | Fungsi |
|---|---|---|
| `GET /api/services` | publik | katalog layanan |
| `POST /api/registrations` | publik | kirim pendaftaran → event `registration.submitted` |
| `POST /api/registrations/:id/verify` | publik (wajib `ref`) | `send` kode / `confirm` kode (lewat email, atau dummy untuk uji) |
| `GET /api/clients` | owner, tim, klien | daftar klien sesuai akses |
| `GET · PATCH /api/clients/:id` | baca: semua sesuai akses · ubah: owner | detail / status, internal tanpa fee, batas revisi |
| `GET · PUT /api/clients/:id/brand-kit` | klien (miliknya), owner; tim baca | brand kit |
| `GET · POST /api/clients/:id/assets` | klien, owner, tim | URL unggah bertanda tangan, catat aset, daftar + URL baca 10 menit |
| `DELETE /api/assets/:id` | klien (unggahannya), owner | hapus aset |
| `GET /api/clients/:id/progress` | klien, owner, tim | progres, gate, invoice |
| `GET · POST /api/tasks` | owner, tim · buat: owner | daftar / tugas manual |
| `PATCH /api/tasks/:id` | owner (bebas), tim (todo→doing→qc, rev→doing/qc) | selesai → `task.done`, `stage.completed` |
| `POST /api/review-gates/:id/decision` | klien, owner, tim | setujui / minta revisi (catatan wajib) |
| `GET · POST /api/invoices` | owner; klien baca miliknya | draf invoice |
| `POST /api/invoices/:id/issue` | owner | terbitkan, nomor berurutan |
| `POST /api/payments/checkout` | klien, owner | sesi bayar (QRIS manual; dummy untuk uji) |
| `POST /api/payments/webhook/:provider` | gateway | verifikasi tanda tangan → lunas → `invoice.paid` |
| `POST /api/payments/:id/claim` | klien, owner | "Saya sudah bayar" + bukti → owner dikabari |
| `POST /api/payments/:id/decision` | owner | tandai lunas / tolak (alasan wajib) |
| `GET · PUT /api/settings` | owner | QRIS & info pembayaran |
| `GET /api/wa-outbox` · `PATCH /api/wa-outbox/:id` | owner, tim | antrean WA + tautan wa.me · tandai terkirim/lewati |
| `GET · POST /api/clients/:id/meetings` | baca: semua sesuai akses · buat: owner, tim | jadwal → kalender + email + WA |
| `PATCH /api/meetings/:id` | owner, tim | ubah jadwal / selesai / batalkan |
| `GET /api/jobs` · `POST /api/jobs/:id/retry` | owner | monitor & ulangi job |
| `GET · POST /api/jobs/run` | cron (`Bearer CRON_SECRET`) | worker orchestrator |
| `GET · POST /api/house-style` | baca: owner, tim · terbit: owner | riwayat versi, satu versi (`?id=`), terbitkan versi baru (catatan wajib) |
| `GET · PUT · DELETE /api/house-style/draft` | owner | draf kerja editor |
| `POST /api/house-style/:id/restore` | owner | pulihkan versi lama sebagai versi baru |
| `GET /api/house-style/brief?role=copy\|design\|video&client=` | owner, tim | brief agen: house style + referensi unggulan + brand kit klien (`&format=text` → markdown) |
| `GET · POST /api/clients/:id/intake` | owner, tim | hasil Intake + status IG · jalankan ulang Intake |
| `PUT /api/clients/:id/brand-profile` | owner, tim | suntingan manual (dikunci dari agen) → spec disusun ulang |
| `GET · PUT /api/clients/:id/creative-spec` | owner, tim | spec aktif/riwayat · suntingan manual, bobot 50–90 → versi baru |
| `POST /api/clients/:id/creative-spec/resolve` | owner, tim | jalankan Style Resolver sekarang |
| `GET /api/clients/:id/creative-spec/brief?role=` | owner, tim | brief agen hilir dari Creative Spec saja |
| `GET /api/integrations/instagram/connect?client=` · `/callback` | klien, owner | izin Instagram → token (server) → snapshot → Intake |
| `GET · POST /api/house-refs` · `PATCH · DELETE /api/house-refs/:id` | baca: owner, tim · ubah: owner | galeri referensi |
| `GET · POST /api/creative-specs` | owner, tim · buat: owner | brief kreatif |
| `GET · POST · PUT /api/clients/:id/strategy?period=YYYY-MM` | owner, tim yang ditugaskan | strategi + kuota + slot · jalankan Agent Strategi · sunting porsi pilar (total 100%) & tema mingguan |
| `POST /api/strategies/:id/apply` | owner, tim yang ditugaskan | setujui → slot masuk `content_calendar` → Copywriter menulis draf |
| `GET /api/calendar?from=&to=&client=` | owner, tim (klien yang ditugaskan) | slot konten untuk Kalender |
| `GET · PATCH /api/slots/:id` | owner, tim yang ditugaskan | slot + riwayat copy + review · ubah jadwal/format/pilar/tema |
| `POST · PUT /api/slots/:id/copy` | owner, tim yang ditugaskan | jalankan Copywriter · suntingan manual (lint dihitung ulang, `submit` → antrean review) |
| `POST /api/slots/:id/review` | owner, tim yang ditugaskan | setujui / minta revisi (catatan), opsi `rewrite` oleh Copywriter |
| `GET /api/review-queue?client=` | owner, tim | antrean review copy |
| `GET · POST /api/clients/:id/writing-samples` | owner, tim | contoh tulisan few-shot · tambah / `import_ig` / `import_approved` |
| `PATCH · DELETE /api/writing-samples/:id` | owner | tandai dipakai / hapus |
| `GET /api/clients/:id/pitch-deck` | owner, tim | feed sekarang vs rencana, mockup, strategi, paket, kesiapan |
| `POST /api/clients/:id/designs` | owner, tim | Agent Desain untuk slot ber-copy yang belum berdesain |
| `GET · POST /api/slots/:id/designs` | owner, tim | versi desain (SVG) · render versi/variasi baru |
| `POST /api/designs/:id/decision` | owner, tim | setujui / minta revisi desain |
| `GET · POST /api/clients/:id/mockups` · `PATCH · DELETE /api/mockups/:id` | owner, tim, klien (minta) | mockup 3D |
| `GET · POST /api/clients/:id/pitch-links` · `DELETE /api/pitch-links/:id` | owner, tim | tautan pitching klien |
| `GET · POST /api/slots/:id/video` | owner, tim | footage, versi edit, musik · antre edit otomatis / revisi EDL |
| `POST /api/slots/:id/footage` · `PATCH · DELETE /api/footage/:id` | owner, tim | tautkan / atur / lepas footage |
| `POST /api/videos/:id/decision` | owner, tim | setujui / minta revisi video |
| `GET · POST /api/music` · `PATCH /api/music/:id` | owner (tim baca) | pustaka musik berlisensi |
| `PUT /api/clients/:id/video-grade` | owner, tim | grading khusus klien |
| `GET /api/review/board?client=&period=` | owner, tim | gerbang strategi & feed + kelengkapan feed |
| `POST /api/strategies/:id/review` | owner, tim | Gerbang 1 strategi: approved / changes_requested / rejected |
| `POST /api/strategies/:id/submit-feed` | owner, tim | kirim feed ke Gerbang 1 |
| `GET /api/review-gates/:id` | owner, tim, klien (Gerbang 2 miliknya) | isi gerbang feed + riwayat |
| `POST /api/review-gates/:id/feed` | owner, tim (G1) · klien (G2) | putusan + catatan per konten |
| `POST /api/review-gates/:id/extra` | owner | konfirmasi revisi tambahan |
| `GET · POST /api/notifications` | semua peran | daftar & tandai dibaca |
| `POST /api/payments/checkout` `{invoice_id, method: gateway|manual}` | klien, owner | sesi bayar VA/QRIS atau transfer manual |
| `POST /api/payments/webhook/:provider` | gateway | xendit / midtrans / dummy |
| `POST /api/payments/:id/decision` `{paid, amount, note}` | owner | konfirmasi transfer manual dengan nominal riil |
| `GET /api/finance/summary?period=YYYY-MM|YYYY` | owner | ringkasan Keuangan lengkap |
| `POST /api/finance/costs` · `DELETE /api/finance/costs/:id` | owner | biaya tim & operasional |
| `POST /api/finance/anomalies/:id` | owner | selesaikan / abaikan anomali |
| `PUT /api/finance/settings` | owner | porsi bagi hasil, hari pengingat, tempo |
| `POST /api/invoices/:id/remind` · `POST /api/invoices/:id/void` | owner | pengingat manual · batalkan invoice |
| `GET /api/publish?client=&month=` | owner, tim | papan Scheduler: sambungan IG, slot + file final + log |
| `POST /api/slots/:id/final-check` `{decision, caption, publish_at, media, target, note}` | owner, tim | Gerbang 3 cek akhir → jadwal / revisi |
| `POST /api/slots/:id/publish` `{action: reschedule|cancel|retry|manual}` | owner, tim | ubah jam · batalkan · coba lagi · tandai tayang manual |
| `GET /api/slots/:id/publish-logs` | owner, tim | log unggahan |
| `GET /api/integrations/meta/connect?client=` · `/callback` · `POST /select` | klien, owner | sambung Instagram lewat Facebook Page |
| `POST /api/clients/:id/complete-period` `{period}` | owner | tandai periode selesai (proyek tanpa jadwal tayang) |
| `POST /api/testimonials` · `GET` | klien · owner | kirim testimoni (setelah bukti bayar) · daftar untuk ditinjau |
| `PATCH /api/testimonials/:id` | klien, owner | ubah izin tampil · sembunyikan/tampilkan |
| `GET /api/ai-runs` | owner | log & total biaya AI |
| `POST /api/admin/users/:id/role` | owner | atur peran & aktif |
| `POST /api/auth/signout` · `GET /auth/callback` | semua | keluar / masuk |

---

## 5. Orchestrator

```
kejadian di database (trigger)        →  emit_event()  →  job_routes  →  jobs (antre)
registration.submitted                    send_registration_ack, notify_owner_new_lead, import_registration
client.created                            create_lead_tasks, request_brand_kit (+60 dtk)
brand_kit.updated                         refresh_previews
task.done / stage.completed               log_progress / advance_workflow
review.approved / changes_requested       advance_workflow / create_revision_task
invoice.paid                              release_final_files, send_receipt (+ WA terima kasih)
client.created                            wa_welcome (WA sapaan disiapkan)
payment.claimed                           notify_owner_payment
meeting.scheduled / rescheduled           schedule_meeting (Google Calendar/Meet atau .ics, email, WA)
meeting.cancelled                         cancel_meeting
```

- Worker mengambil job dengan `FOR UPDATE SKIP LOCKED` (aman dijalankan paralel); job macet >10 menit dibuka lagi.
- Gagal → dicoba ulang 30 dtk, 2 mnt, 8 mnt, 32 mnt; setelah 5 kali → `dead`, owner menekan **Ulangi**.
- Setiap job idempoten (`idem_key`, kunci idempotensi email) dan setiap langkah tercatat di `job_logs`.
- Menambah otomasi baru = satu baris di `job_routes` + satu fungsi di `handlers.ts`.

---

## 6. Mode gratis (tanpa API berbayar)

Alur dan tampilan sama; yang berbeda hanya "mesin" di `src/lib`. Semua dipilih lewat environment, jadi nanti bisa naik ke layanan berbayar tanpa mengubah UI.

**Email (SMTP).** Gmail: aktifkan verifikasi 2 langkah → buat *App Password* → isi `SMTP_HOST=smtp.gmail.com`, `SMTP_USER`, `SMTP_PASS`. Hostinger: pakai akun email domain (`smtp.hostinger.com`, port 465). Isi kredensial yang sama di **Supabase → Authentication → SMTP Settings** supaya email tautan login juga terkirim lewat akun Anda (email bawaan Supabase sangat dibatasi). Gmail pribadi cocok untuk ratusan email per hari; email domain terlihat lebih profesional.

**Verifikasi.** `VERIFY_PROVIDER=email` → kode 6 digit dikirim ke email pendaftar.

**WhatsApp.** Sistem menyusun pesan (sapaan klien baru, konfirmasi jadwal, terima kasih pembayaran) ke kartu **WhatsApp siap kirim** di Dashboard. Tim menekan "Buka WhatsApp & kirim" → WhatsApp terbuka dengan teks terisi. Resmi, gratis, nomor aman. Gateway WA tidak resmi sengaja tidak dipakai karena berisiko nomor diblokir.

**Pembayaran.** `PAYMENT_PROVIDER=manual`. Owner mengunggah QRIS statis bank di Pengaturan → Pembayaran (boleh kosong: klien melihat "QRIS segera tersedia"). Klien membayar, mengunggah bukti, menekan "Saya sudah bayar" → owner menerima email → Keuangan → **Tandai lunas** → kuitansi, WA terima kasih, dan file final terkirim otomatis. Penolakan wajib beralasan dan tercatat (siapa & kapan).

**Kalender.** Tanpa pengaturan: email jadwal membawa lampiran `.ics` (sekali klik masuk Google/Apple/Outlook Calendar), termasuk saat jadwal diubah atau dibatalkan. Untuk Google Calendar + tautan Meet otomatis (gratis):
1. console.cloud.google.com → buat project → aktifkan **Google Calendar API**.
2. OAuth consent screen: External, isi nama aplikasi, lalu **Publish app** (status *In production*; kalau tetap *Testing*, token kedaluwarsa tiap 7 hari).
3. Credentials → OAuth client ID (Web) → redirect URI `https://developers.google.com/oauthplayground`.
4. Buka OAuth Playground → ⚙ *Use your own OAuth credentials* → scope `https://www.googleapis.com/auth/calendar.events` → login dengan akun Google agensi → *Exchange* → salin **refresh token**.
5. Isi `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`; opsional `CALENDAR_TEAM_EMAILS` agar acara muncul di kalender tim.

**Hosting.** Butuh hosting yang menjalankan Node.js (paket Hostinger yang mendukung Node.js/VPS, atau platform seperti Vercel/Netlify/Cloudflare — cek syarat paket gratisnya untuk pemakaian komersial). Supabase gratis dijeda bila proyek tidak aktif sekitar seminggu; cron tiap menit menjaganya tetap aktif.

**Yang masih simulasi:** halaman `/bayar/dummy` (hanya bila `PAYMENT_PROVIDER=dummy`) dan `VERIFY_PROVIDER=dummy` untuk uji lokal.

## 7. House Style

Dashboard → Pengaturan → **House Style**. Owner mengedit, tim membaca. Klien tidak bisa melihat.

- **A–E** memakai form terpandu yang dibangun dari `schema.json`: teks, daftar butir (bisa diurutkan), dan tabel. Setiap bagian punya indikator kelengkapan.
- Isi editor tersimpan otomatis sebagai **draf**. Tim baru memakai isinya setelah **Terbitkan versi baru** (catatan perubahan wajib diisi). Versi lama tidak bisa diubah, tetapi bisa dilihat dan dipulihkan.
- Bagian **B** punya pratinjau safe zone untuk Reels, Story, TikTok, dan feed.
- Bagian **F** adalah galeri: unggah gambar atau video (atau tempel tautan), lalu beri tag jenis, peran (visual/hook/storytelling/motion/layout), lini bisnis, mood, produk, dan agen, plus alasan "kenapa ini bagus" (wajib). Referensi unggulan dibatasi maksimal 10.
- Tab **Untuk agen** menyusun brief untuk copywriter, desainer, dan videographer/editor. Isinya house style aktif, referensi unggulan, dan **brand kit klien** yang dipilih (warna, font, dan grading klien menimpa palet Suspend-cy). Brief ini dipakai tim sekarang, dan nanti menjadi konteks agen AI di Tahap 4.
- Draf awal dan analisis referensinya ada di `docs/house-style-analisis-referensi.md`.

## 8. Intake & Style Resolver (Tahap 3)

Saat klien selesai mendaftar, sistem otomatis menjalankan **Intake**, lalu **Style Resolver**, dan hasilnya adalah **Creative Spec** berversi per klien. Spec ini tampil di Dashboard → Klien → detail klien, dan bisa diedit owner serta tim yang ditugaskan. Agent hilir hanya membaca Creative Spec.

- Bawaannya gratis: Intake memakai aturan dan template lini bisnis, ditambah data Instagram atau isian manual.
- AI opsional: `AI_PROVIDER=anthropic` (berbayar per pemakaian, biaya tercatat di `ai_runs`).
- Detail format, aturan penggabungan, dan bobot ada di `docs/tahap3-intake-style-resolver.md`.

## 9. Strategi & Copywriter (Tahap 4)

Input: Creative Spec aktif + kuota paket (`services.quota` × jumlah, bisa ditimpa `clients.quota_override`).

1. **Agent Strategi** (`lib/agents/strategy.ts`) menyusun pilar & porsi, frekuensi per format, hari & jam posting, tema per minggu (dengan momen bertanggal tetap), dan slot kalender sesuai kuota. Berjalan otomatis setelah Creative Spec baru (`spec.resolved`) dan bisa dijalankan manual di **Dashboard → Strategi** (owner). Bulan berjalan tidak menjadwalkan slot ke tanggal yang sudah lewat.
2. Owner menyunting porsi/tema lalu **Setujui & buat kalender** → slot masuk `content_calendar` dan muncul di **Dashboard → Kalender** (owner & tim yang ditugaskan, lengkap dengan ringkasan pilar & tema minggu).
3. **Agent Copywriter** (`lib/agents/copywriter.ts`) menulis per slot: hook, caption, CTA, hashtag, naskah video per adegan (reels/ads/story), teks slide, alt text, catatan produksi. Few-shot 3–5 contoh dari `writing_samples` (ditandai dulu, lalu klien, IG, copy disetujui). Aturan copy diambil dari Creative Spec. Hasilnya JSON terstruktur, dicek lint (frasa AI, klaim terlarang, larangan klien, durasi, panjang hook, angka tanpa sumber), disimpan berversi di `content_copies`, status `review` → antrean review (`review_gates` internal_qc).
4. Review di laci slot Kalender: setujui (copy dikunci, agen tidak bisa menimpa) atau minta revisi (catatan wajib, opsional ditulis ulang oleh Copywriter memakai catatan itu).

Tanpa AI (`AI_PROVIDER=none`) strategi tetap lengkap dari mesin aturan; copy berupa **template jujur** yang ditandai `[TULIS ULANG]` dan lint "wajib dibenahi" sampai ditulis manusia. Detail: `docs/tahap4-strategi-copywriter.md`.

**Akses:** menu Strategi tetap owner-only sesuai aturan dasar (tim tanpa Keuangan/Strategi). Tim melihat pilar & tema mingguan di Kalender dan mengerjakan copy slot klien yang ditugaskan (RLS `can_work_on`).

## 10. Desain, Feed Mockup & Pitching (Tahap 5)

- **Agent Desain** (`lib/design/render.ts`): Creative Spec + copy slot → SVG 1080×1350 (feed/carousel/ads) atau 1080×1920 (cover reels/story). Warna, font, logo dari `locked_brand`; komposisi (panggung, teks di balik subjek, editorial, scrapbook, promo, isi carousel), safe zone, dan finishing dari `signature_applied`. Foto = aset asli klien; image model tidak dipakai (kolom `designs.support` siap bila nanti ditambahkan, wajib ditandai). Cek otomatis: kontras, panjang teks, logo, foto, penanda template.
- Berjalan sendiri: copy pertama ditulis → draf desain; copy disetujui → versi desain baru. Review di laci desain (setujui / revisi / variasi), unduh SVG (bisa dibuka di Figma/Canva/Illustrator) atau PNG (font & foto disematkan di browser).
- **Feed mockup "sekarang vs rencana"** di halaman klien: feed IG saat ini (Instagram API atau tangkapan layar) berdampingan dengan grid rencana 3 kolom.
- **Mockup 3D** packaging & merchandise (kaos, kemeja, kotak, totebag, tumbler, lanyard, mug, paper bag, topi): three.js dimuat saat dibuka; tanpa WebGL → 2D. Klien bisa meminta dari portal → tugas desainer 3D.
- **Kesiapan** `pitch_readiness()`: paket konten butuh ≥ 9 slot berdesain, paket packaging/3D ≥ 1 mockup. Pitching terjadwal → cek otomatis + tugas H-1 bila belum siap. **Checkout pembayaran ditolak (409) sampai siap**, kecuali owner mencentang "Lewati syarat mockup".
- **Halaman pitching**: `/presentasi/:clientId` (owner/tim, untuk meeting online/offline, layar penuh, panah keyboard) dan tautan klien `/pitch/:token` (token acak, disimpan hash, berlaku 1–30 hari, bisa dicabut, jumlah dibuka tercatat). Klien juga bisa membukanya dari portal.

## 11. Video — Agent Editor/Videographer (Tahap 8)

Alur: unggah footage per slot (A-roll = berbicara, B-roll = visual) → 3 menit setelah unggahan terakhir edit otomatis masuk antrean → **worker video** memproses → hasil masuk review → revisi dengan menyunting EDL → render ulang sebagai versi baru.

Worker (`scripts/video-worker.ts`, jalankan `npm run video:worker` di komputer studio/VPS yang punya ffmpeg; tidak bisa di Vercel):
1. Unduh footage, `ffprobe` (durasi, resolusi, rotasi, audio).
2. Transkripsi Whisper per kata: whisper.cpp lokal (gratis) → OpenAI Whisper API (opsional, berbayar) → tanpa transkripsi (caption diperkirakan dari naskah, ditandai).
3. Deteksi adegan (`select=gt(scene)`) dan jeda (`silencedetect`).
4. `planEdit` (`lib/video/plan.ts`): hook terkuat dipindah ke depan (≤ 5 dtk), take berulang → pakai take terakhir, jeda dipangkas (jump cut), potongan panjang dipecah ≤ 6 dtk dengan punch-in 112% atau B-roll L-cut, durasi maks dari House Style (1:10, edukasi/dokumenter 1:30, ads 30 dtk), montase bila tanpa ucapan.
5. Caption ASS: 2–4 kata/baris, kata kunci warna aksen brand, posisi ~66% tinggi, bayangan tipis, masuk ease-out; plus teks hook di 0,5 dtk pertama. File .srt ikut disimpan.
6. Reframe 9:16 (potong tengah, bisa digeser per potongan), grading = preset House Style + koreksi klien (`brand_profiles.video_grade`), closing logo 1,5–2,5 dtk (scale 96→100% + fade, tidak digrade), musik berlisensi dari pustaka (ducking di bawah suara), loudness −14 LUFS, H.264 `veryfast` CRF 20.

Tabel: `slot_footage`, `video_edits` (berversi, EDL + analisis + cek), `music_tracks` (lisensi wajib). Antrean diambil dengan `claim_video_edit` (SKIP LOCKED, hanya service role); yang macet > 45 menit dikembalikan (maks 3×). Pustaka musik: Pengaturan → Musik berlisensi.

Uji lokal yang sudah dijalankan: footage sintetis 1920×1080 + B-roll vertikal → MP4 1080×1920 12,9 dtk (caption, hook, grading, closing logo, musik ducking) dirender ffmpeg dalam ±16 dtk.

## 12. Review & Approval (Tahap 9)

**Gerbang 1 — internal (owner/tim yang ditugaskan), di Kalender → "Review & approval":**
- *Strategi*: setiap draf baru dari Agent Strategi otomatis membuka gerbang. Setujui → slot masuk Kalender. Revisi (catatan wajib) → Agent Strategi menyusun versi baru memakai catatan itu → gerbang ronde berikutnya. Tolak → disusun ulang dari awal.
- *Feed*: "Kirim ke Gerbang 1" aktif bila semua slot non-story copy disetujui + berdesain. Tinjau per konten: setujui (desain ikut disetujui, Gerbang 2 terbuka), revisi dengan catatan per konten berlabel Teks/Desain/Video → diteruskan ke Copywriter / Agent Desain / Agent Editor (`route_revisions`), atau tolak (alasan wajib) → semua slot ditulis ulang.

**Gerbang 2 — klien, di portal `/portal/:id/review/:gate`:** grid feed + detail (slide, caption, video). Setujui semua atau catatan per konten. Ronde dihitung terhadap `client_rev_limit` (override klien → batas terbesar layanan → 2). Revisi di luar jatah dicatat sebagai **revisi tambahan**: ditahan sampai owner menekan "Biaya sudah disepakati · proses revisi".

**Riwayat**: setiap ronde = baris `review_gates` (+ `decided_role`, `extra`), setiap catatan = `review_items` (kapan diteruskan, kapan selesai). Klien hanya melihat ronde & catatan Gerbang 2.

**Notifikasi** di setiap perubahan status: `notifications` (lonceng di dashboard & portal, dibaca per pengguna) + email (tim: owner + tim yang ditugaskan; klien: PIC) + WhatsApp siap kirim untuk klien.

## 13. Finance (Tahap 10)

1. **Invoice otomatis**: klien menyetujui feed (Gerbang 2) → `auto_invoice` (sekali per klien+periode; paket bulanan tiap periode, proyek sekali). Item dari layanan klien (harga sepakat → harga layanan); ada layanan tanpa harga → draf untuk owner. Klien internal tanpa fee tidak ditagih.
2. **Pengingat terjadwal**: invoice terbit → job tertunda H-3, H0, H+3, H+7 (atur di Keuangan) via email + WhatsApp siap kirim; berhenti sendiri bila lunas/dibatalkan; H+7 juga mengabari owner. Tombol "Ingatkan" untuk kirim manual.
3. **Gateway** (`PAYMENT_PROVIDER`): `xendit` (Invoice API) atau `midtrans` (Snap) — Virtual Account, QRIS opsional (`PAYMENT_QRIS=on`). Webhook `/api/payments/webhook/xendit|midtrans` diverifikasi (token callback / signature SHA-512). Transfer manual selalu tersedia sebagai pilihan kedua. Tanpa gateway = mode gratis seperti sebelumnya.
4. **Agent Finance** (`reconcile_payment`, otomatis tiap pembayaran lunas): kurang bayar (invoice tetap terbuka), lebih bayar, dobel, telat, referensi webhook tak dikenal, nominal bukti beda. Transfer manual: bukti dibaca AI vision (nominal, tanggal, bank, pengirim) bila AI aktif → owner mengonfirmasi nominal yang benar-benar masuk.
5. **Setelah lunas**: invoice.paid → kuitansi + tautan file final 7 hari ke email kontak pendaftaran, unduhan di portal terbuka (job yang sudah ada).
6. **Halaman Keuangan (owner)**: pemasukan, biaya, laba, piutang, anomali; pemasukan per klien (ditagih, diterima, biaya terkait, margin, piutang, telat); invoice + riwayat pengingat; biaya tim & operasional; bagi hasil (bawaan Foundation 30% · Inventaris 30% · Jossie 40%, bisa diubah). Klien internal tanpa fee dikecualikan dari pemasukan, biaya per klien, dan bagi hasil.

## 14. Scheduler, unggah Instagram & Testimoni (Tahap 11)

*Di brief klien disebut "Tahap 9 – Scheduler & Testimoni"; nomor 9 sudah dipakai Review, jadi di kode = tahap 11 / migrasi 0011.*

1. **Gerbang 3 · cek akhir sebelum tayang** (Kalender → *Jadwal tayang & unggah*, owner/tim yang ditugaskan). Slot yang sudah disetujui klien dibuka satu per satu: pratinjau file final, caption final (hook + isi + CTA + hashtag, bisa disunting), jam tayang WIB. Pemeriksaan: caption ≤ 2.200 karakter, ≤ 30 hashtag, ≤ 20 mention, jumlah file per format, rasio feed ≤ 4:5, file milik klien itu, jam ≥ 2 menit dari sekarang. Desain SVG diubah jadi **JPEG** di browser (Instagram tidak menerima PNG/SVG lewat API) dan disimpan sebagai file final; Reels memakai video final yang disetujui + thumbnail sebagai cover; tim juga bisa mengganti dengan file sendiri. "Kembalikan untuk revisi" mengirim catatan ke agen copy/desain/video lewat jalur revisi Tahap 9.
2. **Jadwal → unggah otomatis.** Lolos cek akhir = job `publish_slot` tertunda tepat di `publish_at`. Bila Instagram klien tersambung **lewat Facebook Page** dengan izin `instagram_content_publish`: container → tunggu FINISHED (video dicek tiap 30 detik, maks ±20 menit) → `media_publish` → permalink. Carousel: slide anak dulu, lalu induk. Kuota 100 unggahan/24 jam dicek sebelum mulai. Tanpa sambungan Page (atau slot iklan) = **mode manual**: tim mendapat notifikasi tepat di jamnya, menyalin caption, mengunduh file, mengunggah, lalu menempel tautan postingan.
3. **Log & penanganan galat** (`publish_logs`, tombol *Log* per slot): setiap langkah tercatat dengan kode galat Graph API. Galat sementara (batas laju, server Meta, file belum siap, kuota) dicoba lagi otomatis 2, 5, 15, 30, 60 menit; tim dikabari di percobaan ke-3. Galat permanen (rasio/format file, caption ditolak) langsung *Gagal* + notifikasi tim. Token kedaluwarsa/izin dicabut → sambungan dinonaktifkan, klien diminta menyambung ulang. Aksi pemulihan: *Coba lagi*, ubah jam, batalkan, *Sudah diunggah manual*. Postingan yang sebenarnya sudah terbit tidak pernah diunggah dua kali (status container `PUBLISHED` dicek dulu). Jadwal ulang menaikkan versi; job versi lama berhenti sendiri.
4. **Testimoni.** Form muncul begitu klien **mengirim bukti bayar** (halaman bayar & portal; untuk gateway: setelah lunas), satu per invoice: bintang, cerita (dengan ide kalimat), nama/jabatan, izin tampil (nama · inisial · hanya tim). Tampil di website **hanya bila diizinkan DAN semua slot periode itu sudah tayang** (`period_completions`, otomatis dari Scheduler; owner bisa menandai selesai untuk proyek tanpa jadwal tayang). Klien bisa menarik izin kapan saja dari portal; owner bisa menyembunyikan (Klien → Testimoni) tapi tidak menyunting isi. Publik membaca view `testimonials_public` (nama disamarkan untuk mode inisial; tabel asli tidak bisa dibaca anon). Halaman `/testimoni` + ringkasan di beranda.
5. **Notifikasi:** konten tayang (klien), waktunya unggah manual, tertunda, gagal (tim), sambung ulang IG (klien), periode selesai (klien & tim), testimoni baru (tim), testimoni tampil (klien).

**Setup unggah otomatis (sekali):** developers.facebook.com → buat aplikasi tipe *Business* → tambahkan *Facebook Login for Business* (dan Instagram Graph API) → redirect URI `{SITE}/api/integrations/meta/callback` → izin `instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement, business_management` → isi `META_APP_ID`, `META_APP_SECRET` (opsional `META_CONFIG_ID`). Sebelum App Review disetujui Meta, hanya akun yang terdaftar sebagai admin/developer/tester aplikasi yang bisa menyambung. Klien menyambung dari Portal → Brand kit → *Unggah otomatis*; owner juga bisa dari Kalender. Uji tanpa memposting: `PUBLISH_DRY_RUN=on`.

## 15. Pemetaan prototipe → tahap berikutnya

| Prototipe (artifact) | Tahap |
|---|---|
| Penjadwalan pitching v29, Kalender | 2 |
| Approval per konten v30, Review & revisi | 2 (tabel `review_gates` sudah siap) |
| Invoice v31, QRIS v32, Keuangan v33 | 3 |
| Testimoni v34 | 2 (tabel & tampilan landing sudah ada) |
| Mockup 3D v35 | 3 |
| Agent Strategi & Copywriter v39 | 4 (sudah: migrasi 0006, Strategi, Kalender, antrean review) |
| Agent Desain, feed mockup, mockup 3D, pitching | 5 (sudah: migrasi 0007) |
| Agent Editor video | 8 (sudah: migrasi 0008 + worker) |
| Gerbang 1 & 2, riwayat revisi, notifikasi | 9 (sudah: migrasi 0009) |
| Invoice otomatis, pengingat, gateway, Agent Finance, Keuangan | 10 (sudah: migrasi 0010) |
| Antrean posting IG, testimoni portal | 11 (sudah: migrasi 0011 — cek akhir, unggah otomatis/manual, log, testimoni) |

## Katalog & kontak (Nov 2026)

- Katalog layanan ada di `supabase/migrations/0012_katalog.sql`: 3 paket (Social Media Management, Brand Development, Performance Ads) + 6 layanan satuan (Video Editing, Desain Konten Feed & Story, Liputan & Content Creator, Foto Produk, Desain Logo, Company Profile), harga "mulai dari". Layanan lama disembunyikan, tidak dihapus.
- Kontak resmi: `NEXT_PUBLIC_AGENCY_EMAIL` (suspendcy@gmail.com) dan `NEXT_PUBLIC_AGENCY_WA` (6281216261880) di `.env`; email keluar lewat SMTP Gmail dengan App Password.

## Bahasa halaman (Nov 2026)
- **Halaman klien & publik berbahasa Inggris**: landing, header, `/daftar`, `/masuk`, `/portal/*` (termasuk brand kit, review feed mode klien, presentasi), `/bayar/*`, `/testimoni`, `/pitch/[token]`, form testimoni, katalog (`0012_katalog.sql`), email/WA ke klien di `handlers.ts`, OTP, pesan validasi pendaftaran, dan notifikasi klien di migrasi 0009–0011.
- **Dashboard internal (owner & tim) tetap berbahasa Indonesia.** `FeedReview` memilih bahasa dari `mode` ("client" = Inggris, "internal" = Indonesia).
- Helper: `STAGES_EN`, `tglEn`, `jamEn` di `src/lib/format.ts` untuk tanggal format en-GB di halaman klien.
- Harga tidak berubah.
- Sisa berbahasa Indonesia yang bisa muncul ke klien: sebagian pesan error API (hanya saat gagal) dan nama rapat (`meetings.title`) yang diisi tim.

## Menerapkan migrasi ke Supabase online
1. Supabase → project → **Connect** → salin URI **Session pooler** (IPv4) dan isi password database.
2. GitHub repo → Settings → Secrets and variables → Actions → **New repository secret** `SUPABASE_DB_URL` = URI tadi. Jangan tempel di chat atau file.
3. Actions → **Supabase · terapkan migrasi** → Run workflow → mode **check**. Laporannya menunjukkan isi database, skema lama, dan migrasi yang akan dijalankan.
4. Jalankan lagi dengan mode **apply**. Bila skema lama prototipe (`supabase-schema.sql`) terdeteksi, isi `confirm_reset` dengan `HAPUS SKEMA LAMA`: schema `public` dikosongkan lalu dibangun ulang dari 0001 (data skema lama ikut terhapus; bucket storage tidak disentuh).
5. Database yang dulu diisi lewat SQL Editor tanpa riwayat CLI dikenali otomatis (penanda objek per migrasi) dan dicatat dengan `supabase migration repair`, jadi tidak dijalankan dua kali. Seed awal hanya berjalan bila tabelnya masih kosong.
