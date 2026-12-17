# Tim Agen AI SUSPEND-CY

Lima agen AI bekerja di dalam **Suspendcy Studio** (artefak claude.ai), di menu **Tim**. Folder ini menyimpan definisi mereka sebagai acuan dan riwayat versi. Agen tidak dijalankan dari repo ini.

| Agen | Posisi | File |
|---|---|---|
| Cya | Head of Operations & Finance | [cya.md](cya.md) |
| Cyter | Senior Copywriter & Content Strategist | [cyter.md](cyter.md) |
| PICEL | Senior Graphic Designer & Visual Communication Specialist | [picel.md](picel.md) |
| MOCI | Video Creative Director, Video Editor & Video Production Specialist | [moci.md](moci.md) |
| BUGSY | System Troubleshooter & Bug Specialist | [bugsy.md](bugsy.md) |

## Alur kerja

1. **Owner memberi kerja**, langsung ke agen (tombol "Minta …" di kartunya) atau lewat Cya sebagai proyek dengan daftar tugas.
2. **Cya membagi tugas** lewat registry agen. Tiap tugas menjadi paket (handoff) di tab **Antrian** agen tujuan.
3. **Agen mengerjakan**: klik "Kerjakan", cek brief, jalankan skill. Data yang kurang ditandai `[ISI …]` dan ditanyakan, tidak ditebak.
4. **Hasil dikirim ke Cya** dengan status *review*. Agen bisa saling kirim paket (mis. Cyter → PICEL → MOCI, MOCI → BUGSY).
5. **Owner menyetujui** dengan 👍/👎 + catatan. Catatan menjadi pengetahuan agen untuk brand itu. Posting, pembayaran, deploy, dan hapus data selalu keputusan Owner.

Owner Suspendcy: Jossie.

## Aturan bersama

- Tidak ada fungsi palsu dan tidak ada angka karangan.
- Uji memakai data fiktif berlabel `[UJI FIKTIF]` di sandbox memori, terpisah dari data sungguhan.
- Connector atau API berbayar ditahan sampai Owner memberi izin.
- Sumber belajar disimpan di aturan agen, tidak ditampilkan di kartu dashboard.
- Agen hanya bekerja saat Studio dibuka. Tanpa izin AI, skill berjalan dari aturan bawaan dan tidak memakai token.

## Struktur Studio (mulai seq 253)

Studio dipecah menjadi beberapa file di artefak yang sama:

| File | Isi |
|---|---|
| `index.html` | markup halaman + gaya kecil |
| `css/studio.css` | gaya utama |
| `js/data.js` | data besar: kamus bahasa, pustaka shot, stok, efek suara (`window.SPC_DATA`) |
| `js/studio.js` | seluruh logika Studio dan kelima agen (satu IIFE) |

## Hemat token

1. Ubah file yang relevan saja (mis. `css/studio.css` untuk tampilan), bukan seluruh halaman.
2. Gabungkan revisi kecil menjadi satu batch.
3. Pakai mode tanpa AI untuk tugas rutin (cek brief, QC, Cek Studio, kalender). Panggil Claude hanya untuk tulisan kreatif.
4. Baca definisi agen dari folder ini sebelum mengubah agen, supaya tidak perlu membuka Studio.
