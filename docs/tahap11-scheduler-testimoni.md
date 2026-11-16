# Tahap 11 — Scheduler, unggah Instagram & Testimoni

> Di brief disebut "Tahap 9 – Scheduler & Testimoni". Nomor 9 sudah dipakai Review & Approval, jadi di kode dan migrasi tahap ini = **11** (`0011_publish_testimoni.sql`).

## Alur
```
Gerbang 2 klien setuju ─► slot "approved"
        │
        ▼  Kalender → Jadwal tayang & unggah → [Cek akhir]  (owner / tim yang ditugaskan)
   GERBANG 3: file final (JPEG dari desain / video final / file sendiri) · caption final · jam WIB · lint
        ├─ revisi → review_items + revision.route → agen copy/desain/video (jalur Tahap 9)
        └─ lolos → status scheduled · job publish_slot (run_after = publish_at, idem per versi)
                     │
        ┌────────────┴─────────────┐
   Page tersambung &              tidak tersambung / iklan
   izin publish                     │
        │                          manual_due → notifikasi tim → unggah → tempel tautan → published
   kuota → container(s) → status (poll 30 dtk) → media_publish → permalink → published
        │ galat sementara: retry 2·5·15·30·60 mnt  │ galat permanen / habis: failed + notifikasi tim
        │ token 190/izin: can_publish=false + minta klien sambung ulang
        ▼
   semua slot periode tayang (kecuali iklan & dibatalkan) ─► period_completions ─► testimoni "waiting" → tampil
```

## Meta Graph API
| Format | Container |
|---|---|
| Foto tunggal / desain | `image_url` (JPEG) + `caption` |
| Carousel (2–10) | anak `is_carousel_item=true` (gambar / `media_type=VIDEO`) → induk `media_type=CAROUSEL, children` |
| Reels / video | `media_type=REELS, video_url, share_to_feed=true, cover_url` (thumbnail) |
| Story | `media_type=STORIES` + `image_url` / `video_url` |
| Iklan | tidak diunggah organik → mode manual (Ads Manager) |

- Endpoint: `graph.facebook.com/{META_GRAPH_VERSION}/{ig-user-id}/media`, `/media_publish`, `/{container}?fields=status_code`, `/content_publishing_limit`.
- File diambil Instagram dari signed URL Supabase 2 jam.
- Token = token Page dari token pengguna jangka panjang (tidak kedaluwarsa kecuali password diganti / izin dicabut). Disimpan di `ig_connections` tanpa policy untuk browser; status dibaca lewat `ig_connection_info()`.
- Klasifikasi galat (`src/lib/publish/graph.ts → classify`): 190/463/467 & 10/2xx = token/izin · 4/17/32/613, 2207003/2207020/9007, 5xx, `is_transient` = sementara · 9/2207042 = kuota · 36003/2207009 rasio, 36001/2207004 gambar, 352/2207026 video, 2207010 caption = file/caption.

## Testimoni
| Status | Arti |
|---|---|
| `pending` | izin "hanya untuk tim" — tidak pernah tampil |
| `waiting` | diizinkan, menunggu semua jadwal tayang periode itu selesai |
| `approved` | tampil di `/testimoni` dan beranda |
| `hidden` | disembunyikan owner (alasan dicatat) |

- Form terbuka bila invoice punya pembayaran dengan `claimed_at` (bukti dikirim) atau `status = paid` (gateway).
- Satu testimoni per invoice; bisa diperbarui klien selama belum disembunyikan.
- Mode inisial: `testimonials_public` menampilkan "R.K., Pemilik Kuliner". Tabel asli tidak bisa dibaca anon.

## Uji
- `supabase/tests/publish_test.sql` P1–P12: lint memblokir, klien tidak boleh cek akhir, aset asing ditolak, jadwal manual vs otomatis, info sambungan tanpa token, jadwal ulang (versi + job lama batal), revisi ke agen, testimoni sebelum/sesudah bukti bayar, view publik, tautan IG wajib, periode selesai → testimoni tampil (nama disamarkan), tarik izin, owner sembunyikan, log hanya untuk tim, owner menutup periode.
- Runner unggah diuji dengan Graph API tiruan: feed, Reels + polling, carousel, retry sementara, retry habis, token kedaluwarsa, versi lama, mode manual, container sudah terbit (tidak dobel), rasio ditolak, kuota habis.
