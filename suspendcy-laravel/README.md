# Suspend-cy Studio · versi Laravel

Studio Ops Suspend-cy dengan tampilan dan konsep yang sama seperti prototipe (artefak claude.ai), dibangun ulang dengan **Laravel 13** dan **MySQL** (dikelola lewat **phpMyAdmin**, dijalankan dengan **Laragon**).

## Isi tahap ini

- **Login & peran**: Owner (Riko & Jossie) melihat semua menu. Akun **tim** hanya melihat Ruang Tim. Owner bisa memakai **Lihat sebagai Tim** untuk pratinjau.
- **Tugas ala Trello**: kolom To Do List → Produce → Review → Revisi → Approval → Selesai. Kartu digeser antar-kolom, dan **yang mengerjakan** bisa Agen AI atau anggota tim (agen yang sesuai peran ada di urutan teratas).
- **Agen AI per peran** (9 agen: Intake, Strategi, Copywriter, Desain Grafis, Editor Video, Desain 3D, Scheduler, Finance, Project Manager). Tiap agen punya antrean sendiri, mengerjakan kartu yang ditugaskan kepadanya, lalu berhenti di kolom **Review** untuk dicek manusia. Agen Strategi & Finance khusus owner.
- **Tim**: Anggota (kartu agen + posisi produksi per klien + anggota), Tugas, Kalender per agen, Strategi per agen, Skor KPI.
- **Ruang Tim** (sidebar): Tugas, Kalender, Strategi, Brief & aset, Review & revisi. Hanya pekerjaan milik anggota itu.
- **Klien baru** otomatis membuat 16 tahap alur kerja, tugas produksi per layanan, agenda kalender, slot konten (paket social media), dan invoice DP/pelunasan.
- Kalender bulanan, Strategi (Gerbang 1), Keuangan (penagihan), Pengaturan agen.
- Data contoh: satu klien **ADA Grosir**.

## Menjalankan di Laragon (Windows)

1. Pasang [Laragon](https://laragon.org) (edisi Full sudah berisi PHP, MySQL, phpMyAdmin, Composer). Pastikan PHP **8.3 atau lebih baru** (Menu Laragon → PHP → Version).
2. Salin folder `suspendcy-laravel` ke `C:\laragon\www\suspendcy-laravel`.
3. Klik **Start All** di Laragon.
4. Buka **phpMyAdmin** (Menu Laragon → MySQL → phpMyAdmin, atau `http://localhost/phpmyadmin`, user `root` tanpa kata sandi), lalu buat database baru bernama **`suspendcy`** dengan collation `utf8mb4_unicode_ci`.
5. Buka **Terminal** Laragon di folder proyek, lalu jalankan:

```bash
composer install
```

```bash
copy .env.example .env
```

```bash
php artisan key:generate
```

```bash
php artisan migrate --seed
```

6. Buka **http://suspendcy-laravel.test** (Laragon membuat alamat ini otomatis; kalau belum muncul, klik kanan Laragon → Reload). Bisa juga dengan `php artisan serve` lalu buka http://127.0.0.1:8000.

### Akun awal (ganti kata sandi setelah masuk)

| Akun | Email | Kata sandi |
|---|---|---|
| Owner | riko@suspendcy.test | password |
| Owner | jossie@suspendcy.test | password |
| Tim (Dio, Graphic Designer) | dio@suspendcy.test | password |

Membuat akun lain:

```bash
php artisan studio:user "Nama Anggota" nama@email.com rahasia123 tim --member=5
```

(`--member` = ID anggota tim di tabel `team_members`, terlihat di phpMyAdmin.)

### Agen AI berjalan otomatis

Tombol **Jalankan sekarang** ada di Tim → Anggota dan Dashboard. Supaya agen berjalan sendiri tiap 15 menit, biarkan perintah ini terbuka di terminal Laragon:

```bash
php artisan schedule:work
```

Atau jalankan sekali: `php artisan agents:run` (semua agen) / `php artisan agents:run copy` (satu agen).

## Struktur

| Bagian | Lokasi |
|---|---|
| Tabel database | `database/migrations/2026_11_16_000100_create_studio_tables.php` |
| Data awal (agen, owner, tim, ADA Grosir) | `database/seeders/DatabaseSeeder.php` |
| Alur kerja, peran, kolom, peta peran → agen | `app/Support/Studio.php` |
| Klien baru → tugas, agenda, slot, invoice | `app/Services/Onboarding.php` |
| Angka & status tiap agen | `app/Services/AgentStats.php` |
| Kerja tiap agen | `app/Services/AgentRunner.php` |
| Halaman owner / Ruang Tim | `app/Http/Controllers/OwnerController.php`, `TimController.php`, `resources/views` |
| Tampilan (sama dengan prototipe) | `public/css/suspendcy.css` (+ `laravel.css`), `public/js/studio.js` |

## Belum dipindahkan dari prototipe (tahap berikutnya)

Feed Mockup & Studio AI (render desain di browser), Brand Kit & House Style, portal klien & review klien, pembayaran (Midtrans/Xendit), integrasi Instagram/Meta, WhatsApp, Gmail & Google Calendar. Agen di tahap ini memakai mesin aturan & template; sambungan ke Claude API bisa ditambahkan di `AgentRunner`.
