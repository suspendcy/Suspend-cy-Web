# Lookbook Social Media — mode otomatis

Lookbook 1 bulan: 1 halaman **Wide Shot 15 grid** (look/style/tone sebulan) + halaman **Detail konten unggulan** (pilar, angle, golongan Organik / Organik + Boost / Ads murni).

- Spesifikasi isi & tata letak: `spesifikasi-lookbook.md` (bagian di dalam blok kode = aturan lookbook).
- Contoh tata letak: `wireframe-1-wide-shot.png`, `wireframe-2-detail.png`.

## Cara memanggil (cukup satu baris)

Di proyek klien mana pun, ketik salah satu:

```
LOOKBOOK <ID-PROYEK> <Bulan Tahun>
LOOKBOOK <ID-PROYEK> <Bulan Tahun> IG:@handle FOOTAGE:<link Drive/folder> CETAK:A4
LOOKBOOK BARU IG:@handle FOOTAGE:<link>          (klien belum punya data di Studio)
```

Contoh: `LOOKBOOK SEMUA-ADA Januari 2027 FOOTAGE:https://drive.google.com/...`

## Yang dikerjakan Claude saat menerima perintah itu

Claude **tidak meminta SC mengisi brief**. Brief disusun sendiri dari sumber berikut, berurutan:

1. **Konteks proyek** (`/CLAUDE.md` dan `projects/<ID>/CLAUDE.md`). Jangan memuat data proyek lain.
2. **Database Studio** (protokol `core/shared-protocols/project-context.md`, `projectId == <ID>`):
   - `pc_projects/<ID>`: identitas, KPI, prioritas.
   - `pc_kb`: hanya `verified_fact`, `approved_decision`, `client_preference`, `creative_reference` sebagai pegangan
     (palet, font, gaya foto, pilar, audiens, larangan).
   - **Analisis CYA terbaru** (problem bisnis, strategi, tujuan bulan) di `pc_decisions` / `pc_kb` / handoff CYA.
     Ini dipakai sebagai tujuan bisnis, masalah, dan prioritas funnel lookbook.
   - `pc_refs`: referensi visual/tipografi/layout. `pc_convos`: feedback klien terakhir.
3. **Instagram klien** (jika ada `IG:` atau handle tersimpan di proyek): buka profil lewat browser bawaan
   Claude di komputer SC (atau konektor Instagram bila itu akun SC sendiri). Ambil: bio, 12-15 posting terakhir,
   warna/grading dominan, format yang sering dipakai, posting dengan engagement tertinggi.
   Hasilnya = "grid sekarang" untuk dibandingkan dengan rencana.
4. **Footage / rekomendasi spot** (jika ada `FOOTAGE:`): buka link (Google Drive atau folder di komputer SC),
   lihat foto/cuplikan frame. Untuk tiap spot catat: nama file, lokasi/subjek, cahaya, sudut terbaik,
   cocok untuk format apa (single/carousel/reels), cocok untuk pilar apa.
   Spot yang dianggap berpotensi dipakai sebagai **bahan utama tile grid** dan foto di halaman Detail.

Lalu Claude:

5. Menyusun **BRIEF** sesuai `spesifikasi-lookbook.md` dan menandai setiap baris dengan sumbernya
   (`[Studio]`, `[CYA]`, `[IG]`, `[Footage]`). Yang tidak ditemukan ditulis `[ISI ...]`. **Tidak mengarang.**
6. Menjalankan seluruh lookbook dalam satu kali jalan (Rencana 15 grid → Sampul → Wide Shot → Peta Pilar →
   Detail konten unggulan → Penutup → Cek akhir). Tile grid memakai footage nyata bila ada; prompt gambar AI
   hanya untuk tile yang belum punya foto, dan diberi label "arah visual, bukan foto produk".
7. Menyimpan hasil ke database Studio sebagai `pc_deliverables` (status Draft, `projectId`, `eventId` unik)
   dan mencatat `pc_activity`. Bila sesi tidak bisa menulis ke database, simpan paket ke `projects/<ID>/sync/`
   dan tulis status **belum tersinkron** (jangan menulis Synced).
8. Status lookbook tetap **Draft** sampai Owner (SC) menyetujui. Claude tidak mengirim ke klien.

## File hasil: Canva + PDF + JPEG siap cetak

Tambahkan `CETAK` di perintah bila perlu file cetak, mis. `LOOKBOOK SEMUA-ADA Januari 2027 CETAK:A4`
(pilihan `A4` atau `A3`, landscape). Tanpa `CETAK`, default tetap dibuat A4.

Claude membuat tiga jenis keluaran dari isi yang sama:

1. **Canva** (bisa diedit): desain baru lewat konektor Canva, satu halaman per halaman lookbook.
2. **PDF siap cetak**: halaman disusun sebagai HTML (`<section class="halaman">` per halaman, foto asli klien,
   font brand), lalu dirender dengan `node render-cetak.mjs lookbook.html hasil/ A4 3`:
   - ukuran A4/A3 landscape + **bleed 3 mm** tiap sisi (A4 jadi 303 × 216 mm), latar penuh sampai bleed;
   - teks dan elemen penting minimal 5 mm dari garis potong (area aman);
   - teks tetap vektor (tajam), foto disarankan minimal 300 dpi di ukuran cetaknya.
3. **JPEG per halaman** (`hal-01.jpg`, `hal-02.jpg`, …) **300 dpi**, ukuran sama dengan PDF, untuk dikirim
   lewat WhatsApp atau dicetak per lembar.

Nama file: `LOOKBOOK_<ID>_<YYYY-MM>.pdf` dan `LOOKBOOK_<ID>_<YYYY-MM>_hal-NN.jpg`. File disimpan di folder
proyek bersama dan dicatat di `pc_deliverables` (status Draft).

Catatan cetak:
- PDF dan JPEG dari render ini berwarna **RGB**. Sebagian besar percetakan digital menerimanya dan mengonversi
  sendiri; kalau percetakan meminta **CMYK**, ekspor dari Canva Pro dengan "PDF Print" + CMYK, atau minta
  percetakan mengonversi. Warna di kertas bisa sedikit lebih kusam dari layar, terutama hijau dan oranye terang.
- Garis potong (crop marks) tidak ditambahkan otomatis; tanyakan ke percetakan apakah perlu.
- Sebelum cetak banyak, cetak 1 lembar uji dulu.

## Batasan yang perlu diketahui

- Membaca IG akun orang lain hanya bisa lewat browser bawaan di komputer SC (Instagram membatasi akses dari server).
- Footage di Google Drive perlu konektor Google Drive atau folder yang sudah diizinkan di komputer SC.
  Video dibaca lewat cuplikan frame, bukan ditonton penuh.
- Foto yang belum ada tidak dikarang sebagai foto produk: tile tanpa foto klien diberi gambar arah visual
  berlabel, atau dibiarkan kotak kosong bertuliskan [ISI FOTO].
