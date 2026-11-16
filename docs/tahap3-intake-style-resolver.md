# Tahap 3 — Agent Intake & Style Resolver

## Alur otomatis
```
klien daftar → import_registration → client.created ─(90 dtk)→ run_intake ─→ intake.completed ─→ resolve_style ─→ Creative Spec vN
brand kit diubah ─(120 dtk, digabung)→ run_intake            ig.connected → run_intake
suntingan manual brand profile → intake.completed → resolve_style
bobot klien diubah → style.weight_changed → resolve_style
House Style agensi terbit → house_style.published → resolve_style_all (semua klien; suntingan manual tetap)
```
Setiap langkah adalah job orchestrator: ada retry, log, dan tombol Ulangi di Pengaturan → Otomasi.

## 1. Intake → `brand_intake.brand_profile`
- **Bahan:** form pendaftaran, brand kit, layanan yang dipesan, referensi, data Instagram (Graph API dengan izin klien) atau screenshot sosmed.
- **Engine aturan** (gratis, selalu jalan):
  - lini bisnis ditentukan dari jenis usaha;
  - tone dan sapaan diambil dari "suara brand";
  - audiens, pilar, dan klaim terlarang memakai template per lini;
  - dari Instagram dihitung frekuensi posting, format dominan, hashtag, dan kata kunci.
  - Semua hasil tebakan masuk ke `needs_review`.
- **Engine AI** (`AI_PROVIDER=anthropic`, opsional) memperkaya draf. AI dilarang mengarang angka, kompetitor, atau klaim. Setiap panggilan tercatat di `ai_runs` (token, biaya, latensi).
- **Suntingan manual** disimpan di `overrides` (path → nilai). Field yang ada di sini tidak pernah ditimpa agen. Tombol "Kembalikan ke otomatis" menghapusnya.

Bentuk `brand_profile`:
```json
{ "brand": {"name","business_type","line","one_liner"},
  "tone": {"summary","address","do":[],"dont":[]},
  "audience": {"primary","secondary","pains":[],"motivations":[]},
  "pillars": [{"name","goal","example"}], "competitors": [{"name","handle","note"}],
  "products": [{"name","price","note","hero"}], "claims_allowed": [], "claims_forbidden": [],
  "prohibitions": [], "keywords": [], "hashtags": [],
  "instagram": {"username","followers","posts_per_week","top_formats":[],"summary"} }
```

## 2. Style Resolver → `creative_specs` (kind = 'client')
Resolver bersifat deterministik: input yang sama selalu menghasilkan spec yang sama, tanpa AI. Spec disimpan berversi, satu versi aktif, dan versi lama tidak bisa diubah. Suntingan manual (`overrides`) dipertahankan setiap kali spec disusun ulang.

| Bagian | Pemenang | Isi |
|---|---|---|
| `locked_brand` | **Klien** | logo, palet, font, tone & sapaan, audiens, pilar, produk, klaim boleh/dilarang, larangan, kata kunci, hashtag, kompetitor (untuk dibedakan) |
| `signature_applied.always` | **Suspend-cy** (selalu) | grid, safe zone, hierarki tipografi, ruang kosong minimal, aturan identitas, DO/DON'T |
| `signature_applied` opsional | **Suspend-cy**, diatur bobot | komposisi khas, ritme video per lini, gaya caption/motion, transisi, finishing/grading, aturan copy |
| `reference_direction` | arah mood | aturan "bukan untuk ditiru", mood, referensi klien, referensi agensi yang cocok dengan lini |
| `weight` | 70:30 bawaan (bisa 50–90 per klien) | intensitas: ringan / seimbang / kuat / dominan |
| `quality_checklist` | gabungan | cek identitas klien (logo, palet, klaim, larangan) + signature + checklist House Style |

**Bobot 70:30 (bawaan):**
- 2 komposisi khas dan 2 gaya transisi;
- ruang kosong minimal 35%;
- kekuatan grading "sedang".

**Bobot 80:20:**
- 1 komposisi khas;
- grading halus.

**Bobot 50:50:**
- 3 komposisi khas dan 3 gaya transisi;
- ruang kosong minimal 42%;
- grading penuh.

Palet Suspend-cy **tidak pernah** dipakai di konten klien. Kalau klien belum punya palet, spec memakai warna netral dan mencantumkannya di `missing_inputs`.

## 3. Agent hilir
- `GET /api/clients/:id/creative-spec/brief?role=copy|design|video` — brief yang disusun hanya dari spec.
- `GET /api/house-style/brief?client=` juga mengambil spec bila klien punya spec.
- Prototipe: Studio AI dan kartu brief Ruang Tim membaca Creative Spec, bukan brand kit mentah.

## Yang masih kerangka / perlu setup
- **Instagram Graph API:**
  - buat aplikasi Meta (produk Instagram, scope `instagram_business_basic`);
  - isi `IG_APP_ID` dan `IG_APP_SECRET`;
  - daftarkan redirect `/api/integrations/instagram/callback`.
  - Sebelum App Review, hanya akun tester yang bisa menyambung. Tanpa ini, klien cukup mengunggah screenshot.
- **Screenshot** hanya terbaca otomatis bila AI aktif. Tanpa AI, tim mengisi profil secara manual dari screenshot.
- **AI berbayar per pemakaian** (`AI_PROVIDER=anthropic`). Bawaannya `none`: engine aturan, gratis.
