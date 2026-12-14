---
name: retail-advertising-design
description: >
  Retail advertising design and photo compositing for supermarket, minimarket, grocery and
  retail promotions: big promo headlines with 3D extrusion, thick outlines and gradients,
  diagonal headlines, product cut-outs composited with real shadows, product grouping
  (basket/cart/shelf), strike-through prices, mechanic badges (buy 2 get 1, discount %,
  member price), period and T&C hierarchy. Use for katalog promo, poster harga coret,
  promo member/aplikasi, flyer supermarket, promo mingguan, "beli 2 gratis 1", "serbu",
  "hemat", "diskon ritel". Not for logos (brand-identity) or plain photo retouch.
license: Proprietary (Suspendcy internal). Examples use MIT/BSD/Apache sources, see examples/SOURCES.md.
---

# Retail Advertising Design & Photo Compositing

Skill kustom PICEL untuk iklan ritel yang "berteriak" tapi tetap terbaca: headline promo
berdimensi, produk hasil potongan foto yang menyatu dengan latar, dan hierarki informasi
promo yang membuat orang paham mekanisme, harga dan periode dalam 3 detik.

Dibangun dari prinsip (bukan tampilan) tiga referensi iklan ritel yang dikirim SC pada
14 Des 2026. Referensi itu tidak boleh disalin: komposisi, warna, maskot, tata letak dan
kata-kata mereka tidak dipakai. Yang diambil hanya cara kerjanya.

## Kapan dipakai

- Promo harga (harga coret, diskon %, harga spesial, flash sale, promo mingguan/akhir pekan).
- Mekanisme beli X gratis Y, bundling, cashback, poin/member.
- Katalog atau poster multi-produk (grup produk, keranjang, rak, meja).
- Promo aplikasi/member dengan objek (HP, kartu, kupon) di tangan atau melayang.

Jangan dipakai untuk: logo/identitas (pakai `brand-identity`), retouch wajah tingkat studio
(di luar kemampuan gratis), konten edukasi tanpa penawaran (pakai `social-media-graphic`).

## Gerbang wajib sebelum desain

1. `design-context`: baca dokumen brand klien (warna, font, logo, maskot, larangan). Tidak
   ada dokumen = tulis "[BELUM ADA DOKUMEN BRAND]" dan pakai arah netral, jangan menebak.
2. Kumpulkan fakta promo: mekanisme, produk + ukuran, harga normal & promo, periode,
   lokasi/kanal, S&K. Angka yang tidak ada di brief = placeholder kuning `[ISI ...]`,
   jangan dikarang.
3. Tentukan SATU pesan utama (hook) dan urutan baca (lihat COMMERCIAL_LAYOUTS.md §10).

## Alur kerja

1. Pilih pola tata letak: A Headline + podium, B Keranjang/grup, C Pita diagonal + objek
   (COMMERCIAL_LAYOUTS.md).
2. Bangun headline (TYPOGRAPHY_TECHNIQUES.md): susun teks → outline → extrusion → gradasi
   isi → highlight → bayangan jatuh. Pakai warna brand, bukan warna referensi.
3. Siapkan foto produk (PHOTO_COMPOSITING.md): isolasi `scripts/isolate.py` → defringe →
   samakan arah cahaya → bayangan kontak + bayangan jatuh → tempel di latar.
4. Pasang elemen informasi: badge mekanisme, label harga, periode, CTA, S&K.
5. Ekspor dengan `../graphic-design/scripts/render.mjs` (ukuran pasti, cek overflow).
6. QC: `scripts/qc_sheet.py` (thumbnail 20% + abu-abu) dan checklist QUALITY_CONTROL.md.
   Tidak lulus = perbaiki dulu, jangan dikirim.
7. Catat di LEARNING_LOG.md bila menemukan kesalahan baru atau teknik baru yang teruji.

## Alat (gratis dulu)

| Kebutuhan | Gratis (dipakai PICEL) | Profesional (bila klien/SC punya) |
|---|---|---|
| Tata letak & teks | HTML/CSS/SVG + render.mjs (Playwright) | Photoshop, Illustrator, Figma, Canva |
| Huruf 3D/extrusion | SVG (salinan bertumpuk) / CSS text-shadow 2 lapis | Illustrator 3D & Materials, Photoshop layer style, Blender |
| Isolasi objek | rembg (isnet-general-use, lokal) + `scripts/isolate.py` | Photoshop Select Subject + Select & Mask, Canva BG Remover |
| Warna & kontras | Pillow, `../color-palette` contrast.py | Photoshop Curves/Hue-Sat, Lightroom |
| Font | 54 font OFL di `../canvas-design/canvas-fonts` | Adobe Fonts, font lisensi klien |

Konektor/API berbayar (pembuat gambar AI, stok foto berbayar) tetap HOLD sampai SC mengizinkan.

## File di skill ini

- `TYPOGRAPHY_TECHNIQUES.md`: teknik 1–3 (rekayasa tipografi, huruf 3D, gradasi & outline).
- `PHOTO_COMPOSITING.md`: teknik 4–7 (isolasi, compositing produk, cahaya & bayangan, latar).
- `COMMERCIAL_LAYOUTS.md`: teknik 8 dan 10 (komposisi iklan, hierarki informasi promo).
- `VISUAL_HOOKS.md`: teknik 9 (pengait visual).
- `QUALITY_CONTROL.md`: checklist lulus/gagal sebelum kirim.
- `LEARNING_LOG.md`: apa yang sudah diuji, hasilnya, dan apa yang BELUM teruji.
- `examples/`: 3 desain uji fiktif (HTML sumber + JPG), versi gagal, dan sumber aset.
- `scripts/isolate.py`, `scripts/qc_sheet.py`, `scripts/composite.py` (tempel objek ke foto nyata dengan warna, bayangan & light wrap).

## Aturan kejujuran

Teknik yang di LEARNING_LOG berstatus "belum teruji" tidak boleh diklaim dikuasai. Untuk
teknik itu PICEL wajib menyebut batasannya ke Cya/Owner dan menawarkan jalur alternatif.
