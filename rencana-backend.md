# Suspend-cy Studio Ops · Rencana backend & hosting

_Disusun 12 November 2026. Harga dari sumber publik per Oktober–November 2026, cek ulang sebelum berlangganan._

## Kenapa butuh backend sungguhan

Versi sekarang berjalan sebagai artefak claude.ai. Akses Owner dan Tim sudah dikunci di database artefak, tapi ada yang tidak bisa dilakukan di sana:

| Kebutuhan | Di artefak sekarang | Butuh backend |
|---|---|---|
| Login klien via email / magic link | Simulasi (halaman Masuk & pratinjau portal) | Layanan autentikasi + pengiriman email |
| Klien hanya melihat proyeknya sendiri | Pratinjau oleh owner | Aturan baris (RLS) per akun klien |
| Formulir pendaftaran dari publik | Viewer tidak bisa menulis; jalur manual lewat WhatsApp | Tabel `leads` yang boleh diisi anonim |
| Notifikasi ke owner | Lonceng saat dashboard terbuka | Email/WhatsApp otomatis dari server |
| Halaman publik terindeks Google | Tidak (artefak privat) | Domain + hosting statis |
| Audit login tepercaya | Dicatat perangkat pengguna sendiri | Dicatat server (`record_login`, log auth bawaan) |
| Tugas pindah status saat Tim mengunggah | Diterapkan saat dashboard owner terbuka | Trigger database, langsung |

## Rekomendasi: Supabase + Cloudflare Pages + Resend

Pilihan paling mudah dan murah untuk agensi kecil, karena satu layanan sudah mencakup database, login magic link, penyimpanan file, dan aturan akses.

- **Supabase**: PostgreSQL, autentikasi magic link, Storage untuk file hasil produksi, Row Level Security.
  - Gratis: 50.000 pengguna aktif/bulan, database 500 MB, egress 5 GB. Proyek gratis **dijeda setelah seminggu tidak aktif**, jadi hanya untuk uji coba.
  - Pro: US$25/bulan (±Rp400 ribu). Tanpa jeda, database 8 GB, storage 100 GB, egress 250 GB. Ini yang disarankan saat mulai dipakai klien.
- **Cloudflare Pages** (atau Vercel/Netlify): hosting halaman publik + aplikasi. Paket gratis cukup.
- **Resend**: pengirim email magic link & notifikasi. Gratis 3.000 email/bulan (100/hari), 1 domain. Pro US$20/bulan bila perlu lebih. Pasang sebagai SMTP Supabase supaya email tidak tertahan batas bawaan.
- **Domain**: sekitar Rp140–280 ribu/tahun (mis. `suspendcy.com` / `.id`).

**Perkiraan biaya**: uji coba Rp0 + domain. Operasional: ±Rp400 ribu/bulan (Supabase Pro) + domain per tahun.

### Alternatif

- **Firebase (Google)**: mirip, tapi email link sign-in di paket gratis (Spark) dibatasi **5 email/hari**. Wajib paket Blaze (bayar sesuai pemakaian). Aturan aksesnya lebih sulit diuji untuk relasi klien–tugas–tim.
- **PocketBase di VPS**: paling murah (VPS kecil), tapi Anda yang mengurus server, backup, dan keamanan. Tidak disarankan tanpa developer tetap.

### WhatsApp

Tahap awal cukup tombol `wa.me` (gratis, sudah ada di aplikasi). Pesan WhatsApp otomatis butuh WhatsApp Business API resmi atau gateway pihak ketiga, dan biayanya per pesan. Pertimbangkan setelah volume klien jelas.

## Pembagian akses (sudah diuji)

File `supabase-schema.sql` berisi tabel, aturan akses, dan fungsi. Sudah dijalankan dan diuji di PostgreSQL 16 dengan lingkungan Supabase tiruan:

- **Owner (Riko & Jossie)**: semua tabel; satu-satunya yang bisa mengganti role (`set_user_role`), dan tidak bisa menurunkan dirinya sendiri.
- **Tim**: hanya tugas yang ditugaskan, klien terkait (tanpa nilai kontrak & kontak), jadwal non-keuangan, feed klien terkait. Hanya bisa **menulis file hasil** (`task_files`). Unggahan otomatis memindahkan tugas ke Review internal. Tidak bisa mengubah status, transaksi, strategi, pengaturan, atau role.
- **Klien**: hanya proyeknya sendiri: progres, jadwal (tanpa keuangan), feed yang dikirim untuk review, invoice miliknya, permintaan, testimoni. Persetujuan feed lewat `review_slot`, jadi klien tidak bisa mengubah caption/media. Testimoni yang ditulis klien selalu berstatus menunggu.
- **Publik**: membaca isi website & testimoni yang disetujui, mengirim formulir pendaftaran, tidak bisa membaca pendaftaran orang lain.
- **Klien internal tanpa fee** tidak masuk `finance_report`.

Belum diuji: integrasi Storage (bucket `hasil`) dan alur email magic link sungguhan. Keduanya diuji saat proyek Supabase dibuat.

## Langkah migrasi

1. Beli domain, buat proyek Supabase (gratis dulu untuk uji coba).
2. Jalankan `supabase-schema.sql` di SQL Editor. Buat bucket Storage `hasil` (privat).
3. Pasang Resend sebagai SMTP, aktifkan login Magic Link, set URL situs ke domain Anda.
4. Riko & Jossie login sekali, lalu jadikan owner (perintah di akhir file SQL).
5. Pindahkan data: ekspor CSV dari Pengaturan → Ekspor data, impor ke tabel Supabase.
6. Sambungkan aplikasi ke Supabase (pengganti database artefak), terbitkan di Cloudflare Pages.
7. Undang tim (role `tim`), hubungkan ke `team_members`. Hubungkan akun klien lewat `client_users`.
8. Naik ke Supabase Pro sebelum klien pertama memakai portal.

## Sementara (mode simulasi di artefak)

- Owner & Tim: berjalan sungguhan dengan akses dikunci di database artefak.
- Klien: pratinjau portal oleh owner (Pengaturan → Halaman publik / halaman Masuk). Login klien belum aktif. Kabari klien lewat WhatsApp.
- Formulir pendaftaran: jalur manual via WhatsApp + kode impor.
