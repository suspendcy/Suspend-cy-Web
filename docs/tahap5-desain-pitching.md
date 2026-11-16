# Tahap 5 — Agent Desain, Feed Mockup, Mockup 3D, Halaman Pitching

**Input:** Creative Spec + copy/naskah slot. **Output:** desain per slot (`designs`, berversi, SVG), feed mockup "sekarang vs rencana", mockup 3D (`mockup_items`), presentasi pitching + tautan klien (`pitch_links`).

## Agent Desain (`lib/design/render.ts`, deterministik, gratis)
- Kanvas 1080×1350 (feed, carousel, ads) atau 1080×1920 (cover reels/story; teks di zona aman: atas 15%, bawah 35%).
- **Klien menang:** palet, font (preset brand kit → Google Fonts), logo/wordmark, handle.
- **Suspend-cy menang:** komposisi House Style → template: `panggung`, `balik` (teks di balik subjek; masking final oleh desainer dari foto cutout), `editorial`, `scrapbook`, `promo`, `slide` (isi carousel, margin & nomor halaman konsisten). Grain halus, sedikit kemiringan acak yang stabil per slot (sentuhan tangan, bisa diulang).
- Foto = aset asli klien (footage/desain/final berformat gambar), diputar per slot. **Image model tidak dipakai**; `designs.support` = `{ai:false}` dan wajib `true` bila nanti ada elemen AI.
- Cek: kontras < 4,5:1, teks utama > 7 kata, slide > 25 kata, logo/foto belum ada, penanda `[TULIS ULANG]`.
- `href="asset:<id>"` diganti URL bertanda tangan saat dibaca; ID SVG dibuat unik per desain supaya aman ditampilkan banyak sekaligus.
- Pemicu: copy pertama ditulis → draf desain; `copy.approved` → versi baru; `design.changes` → versi baru + catatan; `strategy.approved` → penyapu.

## Feed mockup & kesiapan
`pitch_readiness(client)` → `{ready, waived, feed{required, needed≤9, designed, approved}, mockup3d{required, done}, strategy}`.
- Paket konten (p-smm, p-ads, s-design): butuh desain untuk min(9, jumlah slot non-story).
- Paket packaging/3D (p-pack, s-3d): butuh ≥ 1 mockup berstatus review/approved.
- `meeting.scheduled` → `pitch_prep`: render yang bisa, bila masih kurang → tugas "Siapkan desain, feed mockup & mockup 3D" jatuh tempo H-1 + email owner.
- Checkout pembayaran menolak (409) sampai siap. Owner bisa mencentang "Lewati syarat mockup" (`clients.mockup_waived`).

## Mockup 3D
kaos, kemeja, kotak, totebag, tumbler, lanyard, mug, paper bag, topi. three.js r128 dari cdnjs, model dari bentuk dasar; warna & logo dari brand kit, desain final tim (`design_asset_id`) menimpa area cetak. Perangkat lemah / tanpa WebGL → mockup 2D SVG.

## Pitching
- `/presentasi/:clientId` (owner/tim yang ditugaskan): pembuka, brand yang kami tangkap, strategi, feed sekarang vs rencana, contoh desain, mockup, paket & langkah berikutnya. Panah/PageUp/PageDown, `f` = layar penuh. Tema terang.
- `/pitch/:token`: token 24 byte acak, disimpan SHA-256, berlaku 1–30 hari (default 14), bisa dicabut, jumlah dibuka tercatat. Desain berstatus review tampil dengan label "draf".
- Portal klien: kartu "Presentasi & mockup" + form minta mockup 3D.
