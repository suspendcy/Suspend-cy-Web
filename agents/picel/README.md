# PICEL · skill profesional dari GitHub

Dipasang 14 Des 2026 atas permintaan SC, memakai CLI resmi `npx skills add` (dijalankan di folder ini, target Claude Code). Isi SKILL.md dan script **tidak diubah** dari sumbernya; versi persis tercatat di `skills-lock.json` (commit + hash). Untuk memulihkan: `cd agents/picel && npx skills install`.

Lokasi: `agents/picel/.claude/skills/<nama-skill>/`.

Orkestrasi: [PICEL_SKILL_INDEX.md](PICEL_SKILL_INDEX.md) · [SKILL_ROUTING.md](SKILL_ROUTING.md) · [SKILL_INTEGRATION.md](SKILL_INTEGRATION.md) · [routing.json](routing.json) · router `tools/router.mjs` · uji `tests/routing.test.mjs`. Claude Code yang dijalankan dari `agents/picel/` memuat skill ini otomatis.

## Skill terpasang (15)

| Skill | Sumber | Lisensi | Untuk PICEL |
|---|---|---|---|
| design-context | ArnavPuri/designskills | MIT | Profil brand (warna, font, suara, audiens) yang dibaca skill lain |
| graphic-design | ArnavPuri/designskills | MIT | Dasar komposisi, warna, tipe + `render.mjs` (HTML → PNG/PDF ukuran pas) |
| typography | ArnavPuri/designskills | MIT | Pasangan font, skala, hierarki teks |
| layout-composition | ArnavPuri/designskills | MIT | Grid, ruang kosong, alur baca |
| color-palette | ArnavPuri/designskills | MIT | Palet OKLCH + `palette.py` |
| brand-identity | ArnavPuri/designskills | MIT | Logo, sistem identitas visual |
| poster-design | ArnavPuri/designskills | MIT | Poster/flyer, bleed, 300 DPI |
| social-media-graphic | ArnavPuri/designskills | MIT | Feed, story, carousel per platform + safe zone |
| ad-creative-design | ArnavPuri/designskills | MIT | Iklan Meta, IAB, LinkedIn, varian A/B |
| banner-design | ArnavPuri/designskills | MIT | Banner web, header email, banner acara |
| design-critique | ArnavPuri/designskills | MIT | Kritik desain + `audit.mjs` (kontras, overflow, ukuran) |
| image-generation | ArnavPuri/designskills | MIT | Pipeline gambar AI (Nano Banana, GPT Image, FLUX, Recraft) |
| product-mockup | ArnavPuri/designskills | MIT | Compositing produk ke adegan foto, mockup perangkat |
| canvas-design | anthropics/skills | Apache-2.0 (+ font OFL) | Karya visual PNG/PDF dari kode, 54 font gratis |
| ai-graphic-design | designrique/ai-graphic-design-skill | MIT | Logo & identitas dengan AI, vektorisasi, mockup, keamanan HKI (bahasa Portugis) |

## Aturan pakai PICEL (tambahan, tidak mengubah skill)

- **Brand terpisah per klien.** `design-context` aslinya menyimpan satu file `.agents/design-context.md`. Untuk PICEL: simpan per klien di `.agents/design-context/<klien>.md`, lalu salin ke `.agents/design-context.md` hanya selama mengerjakan klien itu. Jangan pernah mencampur dua brand.
- **API berbayar ditahan.** `image-generation`, `product-mockup`, dan bagian AI di `ai-graphic-design` butuh `GEMINI_API_KEY` / `OPENAI_API_KEY` / `BFL_API_KEY` / `RECRAFT_API_TOKEN`. Semuanya berbayar dan belum dipasang; perlu izin SC dulu. Tanpa key, `imagegen.py` berhenti dengan pesan jelas (sudah dicek).
- **Jalur gratis untuk file desain asli:** HTML/CSS/SVG → `graphic-design/scripts/render.mjs` (butuh Node + Playwright Chromium), atau `canvas-design` (Python + Pillow + font bawaan).
- Aturan inti PICEL di [`../picel.md`](../picel.md) tetap berlaku di atas semua skill ini.

## Dependensi

| Kebutuhan | Dipakai oleh | Status |
|---|---|---|
| Python 3 (stdlib) | palette.py, contrast.py, imagegen.py | gratis |
| Pillow | export-sizes.py, contact sheet, canvas-design | gratis (`pip install Pillow`) |
| Node + Playwright Chromium | render.mjs, audit.mjs | gratis (`npm i -D playwright && npx playwright install chromium`) |
| Kunci API gambar | image-generation, product-mockup | **berbayar, ditahan** |
| Recraft / Midjourney / Firefly / Photoshop | ai-graphic-design (rujukan alat) | berbayar, hanya panduan |

## Hasil verifikasi (14 Des 2026)

- 15/15 SKILL.md: frontmatter valid, nama = folder, isi identik dengan sumber (diff), lisensi ada di tiap folder.
- `render.mjs`: HTML uji → PNG 1080×1350 tepat.
- `contrast.py`: #F4EDE4 di atas #1E2A5A = 11.79:1, PASS.
- `palette.py`: skala OKLCH dari #1E2A5A keluar.
- `audit.mjs`: jalan, 0 gagal kontras.
- canvas-design: 54/54 font TTF terbaca.
- `imagegen.py`: tanpa key berhenti dengan pesan "no image API key found" (sesuai harapan).

## Skill kustom

| Skill | Sumber | Lisensi | Isi |
|---|---|---|---|
| retail-advertising-design | Suspendcy (dibuat PICEL 14 Des 2026 dari 3 referensi iklan ritel SC, prinsip saja) | Internal; aset contoh MIT/BSD/Apache (lihat examples/SOURCES.md) | 7 dokumen (SKILL, tipografi, compositing, layout, hook, QC, learning log), 2 skrip, 3 contoh uji fiktif |

Tidak tercatat di `skills-lock.json` (bukan dari GitHub); `npx skills list` menampilkannya sebagai "untracked", dan itu wajar.
