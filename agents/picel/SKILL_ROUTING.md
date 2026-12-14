# PICEL · Routing Skill

Cara PICEL memilih skill untuk setiap permintaan desain. Sumber kebenaran: [routing.json](routing.json). Router: `node agents/picel/tools/router.mjs "permintaan"`. Studio memakai salinan routing yang sama (PC_ROUTES).

## Urutan keputusan

1. **Gerbang brand (selalu):** baca profil brand klien ini saja (`design-context`; di Studio: pengetahuan PICEL brand itu). Kosong → tandai warna/font [USULAN] dan minta brand book.
2. **Pilih jalur** dari kata kunci di brief/permintaan. Bila beberapa jalur cocok, ambil yang paling atas di urutan presedensi; jalur lain dicatat sebagai "juga menyentuh" dan dipakai sebagai tahap lanjutan.
3. **Pakai skill utama jalur**, lalu pendukung, lalu typography + layout-composition (selalu).
4. **Produksi** dengan jalur gratis jalur itu.
5. **QC (selalu):** design-critique + contrast.py, lalu QC 10 kriteria Studio (lolos ≥ 16/20, keterbacaan 2/2).

Presedensi: critique → final-artwork → brand-identity → retail-ad → product-compositing → photo-manipulation → typography-ad → poster → editorial → banner → social → general.

## Tabel jalur

| Jalur | Aktif bila permintaan menyebut | Skill utama | Pendukung | Skill Studio | Produksi gratis |
|---|---|---|---|---|---|
| **Kritik & evaluasi** | evaluasi, kritik, review/cek/audit desain, "apa yang salah" | design-critique | color-palette | /evaluasi-desain, /cek-kontras, /cek-brand | capture → checklist → contrast.py → skor 10 kriteria |
| **Artwork final** | file final, ekspor/export, resize, semua ukuran, kirim ke percetakan, master file | graphic-design (render.mjs) | poster-design (spek cetak), design-critique | /spek-sosmed, /poster | render.mjs → export-sizes.py → bleed 3 mm/300 DPI/cek CMYK |
| **Identitas brand** | logo, identitas visual, brand kit, branding, rebrand, guideline, maskot | brand-identity | color-palette, typography, ai-graphic-design | /analisis-guideline, /sistem-visual, /palet-warna, /sistem-tipografi, /panduan-visual | logo SVG dari kode → papan render.mjs → vektorisasi & cek HKI |
| **Iklan ritel & promo harga** | supermarket, minimarket, swalayan, toserba, ritel, harga coret, beli X gratis Y, buy X get Y, bundling, promo member/mingguan/akhir pekan, flash sale, serbu, cashback, kupon belanja, katalog promo | retail-advertising-design | ad-creative-design, poster-design, color-palette, canvas-design · alat isolate.py, qc_sheet.py | /iklan, /poster, /hierarki-visual | fakta promo → pola A/B/C → headline 3D → isolate.py → bayangan searah → render.mjs → qc_sheet.py |
| **Compositing produk** | mockup, compositing, foto produk, packshot, kemasan, produk di latar | product-mockup | graphic-design, color-palette · alat rembg | /kemasan, /konsep-visual | foto asli → rembg → latar + bayangan + cahaya searah → render.mjs |
| **Manipulasi foto** | retouch, edit foto, hapus/ganti latar, color grading, cutout, kolase, duotone | *(tidak ada skill khusus)* | graphic-design, color-palette · alat rembg, Pillow/OpenCV, Photopea | – | rembg / Pillow / OpenCV / CSS blend; retouch kulit = manusia |
| **Iklan (termasuk tipografi)** | iklan, ads, Meta/Google/display ads, sponsored, boost, A/B | ad-creative-design + typography | layout-composition, color-palette | /iklan, /hierarki-visual | AIDA + CTA, tipe sebagai visual, tiap ukuran via render.mjs, 2-4 varian |
| **Poster promosi** | poster, flyer, pamflet, baliho, spanduk, x-banner, brosur | poster-design | typography, layout, color-palette, canvas-design | /poster, /brosur, /key-visual | kerangka komposisi → HTML/SVG → render.mjs (canvas-design untuk poster artistik) |
| **Editorial** | editorial, majalah, buku, zine, katalog, lookbook, company profile, annual report, spread | layout-composition + typography | canvas-design, color-palette | /brosur, /presentasi, /hierarki-visual | grid modul + skala tipe editorial → HTML per halaman → render.mjs --pdf |
| **Banner** | banner, header email, hero image, cover Facebook/LinkedIn/YouTube | banner-design | typography, layout | /banner | pola split/centered → satu CTA → render.mjs |
| **Media sosial** | feed, post, story, reels cover, carousel, Instagram, TikTok, LinkedIn | social-media-graphic | typography, layout, color-palette | /spek-sosmed, Feed IG | ukuran + safe zone → template HTML → render.mjs; copy Cyter apa adanya |
| **Umum** | selain di atas (kartu ucapan, ilustrasi, key visual bebas) | graphic-design | typography, layout, color-palette, canvas-design | /konsep-visual, /arah-desain | kode → render.mjs; canvas-design untuk karya seni |

Contoh: "Iklan feed Instagram promo 12.12" → **Iklan** (juga menyentuh Media sosial: ukuran 1080×1350 & safe zone diambil dari social-media-graphic). "Tolong review desain poster ini" → **Kritik**, bukan Poster.

## Ketergantungan antar-skill

- Semua skill desain → `design-context` (profil brand).
- poster, social, ad, banner, product-mockup → `graphic-design/scripts/render.mjs` untuk produksi gratis.
- Semua skill format → `typography`, `layout-composition` untuk keputusan tipe & tata letak.
- Semua jalur → `design-critique` sebelum diserahkan.
- `export-sizes.py` (di folder image-generation) boleh dipakai karena hanya Pillow; `imagegen.py` & `videogen.py` DITAHAN.

## Uji

`node agents/picel/tests/routing.test.mjs` → 48 permintaan contoh (ID & EN) harus masuk jalur yang tepat, semua skill terpasang dirujuk, tidak ada skill berbayar yang ikut terpilih. Hasil 14 Des 2026: **48/48** (termasuk 8 kasus jalur iklan ritel). Router Studio (PC_ROUTES di draf A) harus disalin ulang dari routing.json sebelum dipasang.
