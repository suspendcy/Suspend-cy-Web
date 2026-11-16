# Suspend-cy Studio Ops — panduan kerja repo

Aplikasi agensi Suspend-cy (di bawah Pantas Group): Next.js 14 (App Router) + Supabase. Dari pendaftaran klien sampai pembayaran, produksi konten oleh agen AI per peran, review, jadwal tayang, testimoni, dan KPI.

## Aturan tetap
- Brand: Deep Navy #0D1B3D, Royal #1E3A8A, Sky #6FA8DC, Off White #F7F8FB, Charcoal #1A1A1A. Font Space Grotesk (judul) + Inter (isi). Filosofi "Freedom × Void".
- Tema gelap untuk dashboard owner/tim; tema terang untuk halaman publik & portal klien.
- Jangan ubah isi menu sidebar. Jangan hapus fitur yang sudah ada.
- Akses dijaga di database (RLS), bukan hanya di UI:
  - Owner (Riko & Jossie): akses penuh + kelola role.
  - Tim: tanpa Keuangan dan Strategi; hanya klien/tugas yang ditugaskan (`can_work_on`).
  - Klien: hanya proyeknya sendiri.
  - Klien internal tanpa fee tidak masuk Keuangan.
- Bahasa: halaman klien & publik **bahasa Inggris**; dashboard internal owner/tim **bahasa Indonesia**. Harga katalog tidak diubah tanpa permintaan.
- Tandai bagian yang masih simulasi/manual. Maksimal 3 pertanyaan klarifikasi, selebihnya lanjut dengan asumsi tertulis.
- Setiap tahap ditutup laporan berbahasa Indonesia: yang selesai, yang masih simulasi, langkah berikutnya.

## Keamanan
- Jangan pernah meminta service_role key, password database, atau App Password Gmail di chat. Rahasia hanya di `.env` lokal atau GitHub/Vercel secrets.
- Email agensi: suspendcy@gmail.com · WhatsApp: 6281216261880 (`src/lib/contact.ts`).
- Jangan mengubah database online tanpa konfirmasi eksplisit pemilik.

## Database
- Migrasi berurutan di `supabase/migrations/0001…0012`. Seed: `supabase/seed.sql`, `supabase/seed_house_style.sql`. Worker cron: `supabase/cron.sql` (manual).
- Terapkan ke project online lewat GitHub Actions **"Supabase · terapkan migrasi"** (`.github/workflows/supabase-migrate.yml`, butuh secret `SUPABASE_DB_URL`), atau lokal: `SUPABASE_DB_URL=… bash scripts/supabase-migrate.sh check|apply`.
- `supabase-schema.sql` di root adalah skema lama prototipe artefak, **tidak kompatibel**; jangan dijalankan lagi.
- Uji lokal: `TEST_DB_URL=… npm run db:test` (PostgreSQL 16 + stub auth).

## Agen AI
Satu agen per peran (Intake & Gaya, Strategi, Copywriter, Desain Grafis, Editor Video, Desain 3D, Scheduler, Finance, Project Manager), masing-masing dengan antrean sendiri; gerbang persetujuan tetap manusia (Gerbang 1 internal, Gerbang 2 klien, cek akhir sebelum tayang). Orchestrator job di `src/lib/orchestrator/`, agen di `src/lib/agents/`.

Detail fitur per tahap: `README.md` dan `docs/`.
