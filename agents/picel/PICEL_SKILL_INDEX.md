# PICEL · Indeks Skill

Daftar semua kemampuan PICEL dan tempatnya. File skill asli **tidak disalin**; indeks ini hanya merujuk ke `.claude/skills/<nama>/SKILL.md`.

Dokumen terkait: [SKILL_ROUTING.md](SKILL_ROUTING.md) (kapan skill dipakai) · [SKILL_INTEGRATION.md](SKILL_INTEGRATION.md) (cara skill bekerja bersama, prioritas, konflik) · [routing.json](routing.json) (sumber tunggal routing).

## 1. Skill GitHub (15, terpasang 14 Des 2026)

| Skill | Lapisan | Kemampuan inti | Jalur produksi gratis | Bagian berbayar (DITAHAN) |
|---|---|---|---|---|
| [design-context](.claude/skills/design-context/SKILL.md) | Gerbang brand | Profil brand (warna, font, suara, audiens) dibaca skill lain; `contrast.py` | `contrast.py` (stdlib) | – |
| [brand-identity](.claude/skills/brand-identity/SKILL.md) | Spesialis | Logo SVG + varian, peran warna, sistem font, pola, favicon, dokumen guideline | SVG dari kode + render.mjs | Eksplorasi logo via AI |
| [ai-graphic-design](.claude/skills/ai-graphic-design/SKILL.md) | Pelengkap | Briefing brand, vektorisasi raster→vektor, mockup, keamanan HKI (bahasa Portugis) | Panduan + Python | Recraft/Midjourney/Firefly (rujukan saja) |
| [poster-design](.claude/skills/poster-design/SKILL.md) | Spesialis | Poster/flyer: kerangka komposisi, hierarki 4 level, spesifikasi cetak | HTML/CSS → render.mjs | Jalur AI (default skill) |
| [social-media-graphic](.claude/skills/social-media-graphic/SKILL.md) | Spesialis | Post, story, carousel, cover; ukuran & safe zone per platform | HTML/CSS template → render.mjs | Jalur AI (default skill) |
| [ad-creative-design](.claude/skills/ad-creative-design/SKILL.md) | Spesialis | Iklan berbayar: IAB, Meta, LinkedIn, PMax; AIDA, CTA, varian A/B | HTML/CSS → render.mjs | Jalur AI |
| [banner-design](.claude/skills/banner-design/SKILL.md) | Spesialis | Banner web, header email, banner acara | HTML/CSS → render.mjs | Jalur AI (default skill) |
| [product-mockup](.claude/skills/product-mockup/SKILL.md) | Spesialis | Adegan produk, mockup perangkat, before/after, callout | rembg + HTML/SVG → render.mjs | Adegan produk via AI edit |
| [graphic-design](.claude/skills/graphic-design/SKILL.md) | Umum + produksi | Komposisi, warna, tipe untuk grafis bebas; `render.mjs` (HTML→PNG/PDF ukuran persis) | render.mjs (Node + Playwright) | Jalur AI (default skill) |
| [canvas-design](.claude/skills/canvas-design/SKILL.md) | Umum (seni) | Karya visual PNG/PDF dari filosofi visual; 54 font OFL | Python + Pillow | – |
| [typography](.claude/skills/typography/SKILL.md) | Pendukung (selalu) | Skala tipe, pasangan font, hierarki, keterbacaan | – | – |
| [layout-composition](.claude/skills/layout-composition/SKILL.md) | Pendukung (selalu) | Grid, ruang kosong, hierarki visual, pola baca | – | – |
| [color-palette](.claude/skills/color-palette/SKILL.md) | Pendukung | Skala OKLCH, netral, warna semantik, uji kontras; `palette.py` | `palette.py` (stdlib) | – |
| [design-critique](.claude/skills/design-critique/SKILL.md) | QC (selalu) | Kritik berurutan + `audit.mjs` (kontras, overflow) | audit.mjs (Playwright) | – |
| [image-generation](.claude/skills/image-generation/SKILL.md) | **DITAHAN** | Pipeline gambar AI multi-model; `export-sizes.py` (Pillow, gratis, boleh dipakai) | Hanya `export-sizes.py` | Seluruh `imagegen.py` |

## 1b. Skill kustom Suspendcy (1, dibuat 14 Des 2026)

| Skill | Lapisan | Kemampuan inti | Jalur produksi gratis | Status uji |
|---|---|---|---|---|
| [retail-advertising-design](.claude/skills/retail-advertising-design/SKILL.md) | Spesialis (jalur `retail-ad`) | Iklan ritel: headline 3D/outline/gradasi, isolasi & compositing produk, bayangan searah, keranjang/grup produk, pita diagonal, hierarki harga-periode-S&K, QC ritel | `scripts/isolate.py` (rembg), `scripts/qc_sheet.py`, HTML/SVG → render.mjs | 6 teknik teruji, 4 teruji sebagian; interaksi tangan/manusia belum teruji ([LEARNING_LOG](.claude/skills/retail-advertising-design/LEARNING_LOG.md)) |

## 2. Skill Suspend-cy di Studio (21) dan pasangan GitHub-nya

Skill Studio menghasilkan **spesifikasi 11 bagian** dan QC 10 kriteria; skill GitHub mengisi keahliannya dan membuat file.

| Skill Studio | Pasangan GitHub |
|---|---|
| /analisis-guideline, /panduan-visual | design-context, brand-identity |
| /sistem-visual | brand-identity, color-palette, typography, layout-composition |
| /palet-warna, /cek-kontras | color-palette (+ contrast.py) |
| /sistem-tipografi | typography |
| /cek-brand | design-context, design-critique |
| /spek-sosmed | social-media-graphic |
| /key-visual | graphic-design, canvas-design (lalu adaptasi: social-media-graphic, banner-design, ad-creative-design) |
| /poster, /brosur | poster-design |
| /banner | banner-design |
| /kemasan | product-mockup (arah desain dari dieline klien) |
| /presentasi | layout-composition, typography |
| /iklan | ad-creative-design + typography |
| /konsep-visual, /moodboard, /arah-desain, /rasional | graphic-design, canvas-design (filosofi visual) |
| /hierarki-visual | layout-composition, typography |
| /evaluasi-desain | design-critique |

## 3. Alat di luar folder PICEL

| Alat | Lokasi | Untuk |
|---|---|---|
| rembg (hapus latar) | `Claude-Background-Removal-Plugin-master/` di akar repo | compositing produk, manipulasi foto |
| Pillow / OpenCV | Python | koreksi warna, grading, kolase |
| Photopea | browser (manual) | retouch yang butuh tangan |
