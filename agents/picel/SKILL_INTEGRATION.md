# PICEL · Integrasi Skill

Cara 15 skill GitHub, 1 skill kustom (retail-advertising-design), 21 skill Studio, dan aturan inti PICEL bekerja bersama tanpa saling bertentangan.

## 1. Arsitektur berlapis

```
Lapisan 0  Aturan inti PICEL (agents/picel.md) + pagar global Studio      ← selalu menang
Lapisan 1  Gerbang brand: design-context per klien / pengetahuan PICEL brand itu
Lapisan 2  Routing (routing.json) → satu jalur utama
Lapisan 3  Skill spesialis jalur itu (poster, social, ad, banner, product-mockup, brand-identity, design-critique)
Lapisan 4  Pendukung: typography, layout-composition, color-palette (+ canvas-design, ai-graphic-design bila relevan)
Lapisan 5  Produksi gratis: render.mjs, canvas-design, export-sizes.py, rembg, Pillow
Lapisan 6  QC: design-critique + contrast.py → QC 10 kriteria Studio (≥ 16/20) → Owner
DITAHAN    image-generation (imagegen.py, videogen.py) dan semua jalur AI berbayar
```

Wadah output tetap **spesifikasi 11 bagian Studio**. Skill GitHub mengisi isinya (ukuran, komposisi, tipe, warna) dan membuat file.

## 2. Aturan prioritas

1. **Brand guideline klien** di atas gaya desain generik. Angka/warna/font di skill hanya contoh; diganti dengan milik brand.
2. **Kebutuhan proyek/brief** di atas template generik (ukuran, platform, jumlah, tenggat dari brief Cya).
3. **Skill khusus** di atas skill umum untuk tugasnya: poster-design > graphic-design > canvas-design untuk poster; ad-creative-design > social-media-graphic untuk iklan berbayar; design-critique memimpin bila tugasnya menilai.
4. **Skill Suspend-cy melengkapi**, bukan diganti: spesifikasi 11 bagian, QC 10 kriteria, batas peran (copy ke Cyter, video ke MOCI, web ke BUGSY) tetap berlaku; skill GitHub tidak menambah tugas di luar peran PICEL.
5. **Hak cipta & orisinalitas** selalu: referensi = inspirasi, bukan template; font hanya yang berlisensi bebas (OFL bawaan canvas-design) atau milik brand; cek kemiripan logo (ai-graphic-design §10).
6. Tambahan Suspend-cy: **API berbayar ditahan** sampai Owner mengizinkan; jalur "AI (default)" di skill mana pun diganti jalur kode.

## 3. Konflik yang ditemukan dan penyelesaiannya

| # | Konflik | Penyelesaian |
|---|---|---|
| 1 | design-context menyimpan **satu** file brand (`.agents/design-context.md`); PICEL wajib memisah brand per klien | Profil per klien di `.agents/design-context/<klien>.md`, disalin ke `.agents/design-context.md` hanya selama mengerjakan klien itu; di Studio memakai pengetahuan PICEL per brand |
| 2 | graphic-design, poster, social, banner menyebut **AI image generation sebagai default** | Default PICEL = jalur kode (HTML/CSS/SVG → render.mjs). Jalur AI ditahan |
| 3 | canvas-design: "90% visual, 10% teks", filosofi seni | Hanya untuk karya yang dipimpin visual (key visual ekspresif, poster artistik, ilustrasi). Tidak untuk iklan/feed padat informasi |
| 4 | brand-identity dan ai-graphic-design sama-sama membahas logo | brand-identity = utama (proses & output). ai-graphic-design = pelengkap untuk briefing, vektorisasi, mockup, HKI. Alat berbayarnya hanya rujukan |
| 5 | typography & layout-composition ditulis untuk **web** (rem, clamp, CSS grid responsif) | Pakai prinsipnya (skala, pasangan, hierarki, grid, spasi). Untuk kanvas tetap (1080×1350, A3) ukuran ditulis dalam px/mm tetap |
| 6 | design-critique punya rubrik sendiri; Studio punya QC 10 kriteria | design-critique = proses menemukan & memperbaiki masalah; skor akhir tetap QC 10 kriteria Studio (≥ 16/20, keterbacaan 2/2) |
| 7 | design-critique `audit.mjs` dibuat untuk halaman web | Untuk gambar statis: Read gambar + checklist + contrast.py; audit.mjs untuk desain yang dibuat sebagai HTML |
| 8 | ad-creative-design vs social-media-graphic untuk "iklan feed IG" | Kata iklan/ads/sponsored/boost → jalur Iklan (AIDA, CTA, varian); ukuran & safe zone tetap diambil dari social-media-graphic |
| 9 | Batas teks: Studio "±20 kata", ad-creative-design 5-8 kata headline | Keduanya berlaku: headline 5-8 kata, total teks ≤ ±20 kata |
| 10 | export-sizes.py ada di folder image-generation (ditahan) | Script itu hanya Pillow, boleh dipakai. Yang ditahan hanya imagegen.py & videogen.py |

## 4. Alur kerja praktis

**Brief dari Cya → file siap review**
1. Cya bagi tugas → paket ke PICEL (handoffs).
2. Studio: routing memilih jalur; aturan skill masuk ke instruksi PICEL; PICEL menyusun spesifikasi 11 bagian.
3. Produksi terjadwal (bila dipasang): router.mjs → skill jalur → render PNG → cek → tempel di paket.
4. Owner cek di Antrian PICEL → setujui/revisi → Cya.

**Proyek identitas brand:** design-context (kosong) → brand-identity (logo SVG, warna, font) → color-palette (skala + kontras) → typography (pasangan) → ai-graphic-design (vektorisasi, HKI) → design-critique → simpan sebagai profil brand klien.

**Poster promosi:** design-context → poster-design (kerangka, hierarki) → typography → render.mjs → design-critique → artwork final (bleed, DPI, CMYK).

**Iklan tipografi:** design-context → ad-creative-design (AIDA, CTA) + typography (tipe sebagai visual) → layout → render semua ukuran → 2-4 varian A/B → design-critique.

**Iklan ritel:** brief Cya → design-context → retail-advertising-design (pola A/B/C, headline 3D, isolate.py, bayangan searah, hierarki harga-periode-S&K) → render.mjs → qc_sheet.py + QUALITY_CONTROL.md ritel → design-critique. Konflik dengan product-mockup diselesaikan oleh presedensi: retail-ad menang bila ada konteks promo/ritel; product-mockup tetap untuk foto produk tanpa promo. Celah: interaksi tangan/manusia belum teruji (butuh foto klien).

**Compositing produk:** foto asli klien → rembg → product-mockup (staging, bayangan, cahaya) → render.mjs → design-critique (produk tidak berubah).

**Media sosial (bulanan dengan Cyter):** kalender Cyter → social-media-graphic (ukuran, safe zone, carousel) → template HTML seragam → render semua post → Feed IG Studio untuk cek grid.

## 5. Konflik yang belum terselesaikan

1. **Manipulasi/retouch foto tidak punya skill khusus.** Hanya alat (rembg, Pillow/OpenCV, Photopea manual). Retouch kulit/wajah tingkat studio belum bisa.
2. **Editorial multi-halaman** (buku, annual report panjang) belum punya skill khusus; layout + typography + render.mjs --pdf cukup untuk 4-20 halaman sederhana, belum untuk tata letak buku penuh.
3. **ai-graphic-design berbahasa Portugis**; dipakai sebagai rujukan, tidak diterjemahkan (file asli dijaga).
4. **Studio belum memakai routing ini** sampai draf "skill GitHub otomatis" (A + B) dipasang.
5. Konversi **CMYK** hanya lewat Pillow ImageCms + profil ICC dari percetakan; belum ada profil default.
