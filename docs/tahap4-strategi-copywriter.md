# Tahap 4 — Agent Strategi & Copywriter

**Input:** Creative Spec aktif (Tahap 3) + kuota paket klien.
**Output:** strategi bulanan per klien (`strategies`), slot kalender (`content_calendar`), copy JSON per slot berstatus review (`content_calendar.copy` + riwayat `content_copies`).

## Alur otomatis (orchestrator)

| Event | Job | Hasil |
|---|---|---|
| `spec.resolved` (Creative Spec versi baru) | `plan_strategy` (30 dtk) | strategi draf bulan ini/depan (setelah tgl 20 → bulan depan) |
| `strategy.requested` | `plan_strategy` | jalankan ulang (tombol "Susun ulang") |
| `strategy.approved` (RPC `apply_strategy`) | `write_copy_batch` | Copywriter menulis semua slot baru |
| `copy.requested` (revisi oleh Copywriter) | `write_copy` | versi copy baru dengan catatan reviewer |

Strategi yang sudah disetujui tidak ditimpa otomatis. Copy yang sudah disetujui dikunci (RPC `save_slot_copy` menolak agen).

## Kuota

`client_quota(client)` = Σ `services.quota` × jumlah layanan, lalu ditimpa `clients.quota_override` bila ada.
Contoh p-smm: `{"feed":4,"carousel":4,"reels":4,"story":8}` → 12 post + 8 story.

## Agent Strategi (mesin aturan, deterministik)

- **Pilar**: dari `locked_brand.pillars`; porsi bawaan 1→100, 2→60/40, 3→40/30/30, 4→30/30/20/20, 5→25/20/20/20/15. Pembagian jumlah memakai largest remainder; pilar tidak berurutan sama.
- **Minggu**: Senin–Minggu; minggu awal/akhir < 2 hari digabung ke tetangganya. Fokus pilar bergiliran. Momen bertanggal tetap (Harbolnas, Hari Ibu, HUT RI, dll.) ditandai; hari besar lunar sengaja tidak ditebak.
- **Hari & jam**: per lini bisnis (F&B Kamis/Jumat/Sabtu 11:00/17:00, dst.) — titik awal, ganti dengan jam terbaik dari Insights setelah 4 minggu.
- **Slot**: format diselang-seling (reels tidak berurutan), tersebar merata; story 08:00. Bulan berjalan tidak memakai tanggal yang sudah lewat.
- **AI (opsional)**: hanya memperhalus teks tema mingguan; jumlah & struktur slot tetap dari aturan.
- **Suntingan manual**: porsi pilar (total wajib 100%) dan tema → engine `manual`.

## Agent Copywriter

Prompt = Creative Spec (tone, sapaan, audiens, produk, klaim boleh/dilarang, larangan klien, aturan copy Suspend-cy, pola hook, durasi video) + 3–5 contoh tulisan (few-shot, tiru suara bukan isi) + slot (format, pilar, tema, tujuan, tanggal, catatan revisi, versi sebelumnya).

Bentuk JSON per slot:

```json
{ "hook": "", "caption": "", "cta": "", "hashtags": ["#…"],
  "script": { "duration_s": 30, "scenes": [{ "t": "0–3 dtk", "visual": "", "voiceover": "", "on_screen": "" }], "closing": "" },
  "frames": [{ "h": "", "sub": "" }], "alt_text": "", "notes": "",
  "lint": [{ "level": "error|warn", "msg": "" }], "engine": "ai|template|manual",
  "few_shot_ids": [], "spec_version": 3, "status": "draft", "written_at": "" }
```

**Lint** (dihitung ulang setiap simpan): frasa terdengar AI, klaim terlarang, larangan klien, penanda `[TULIS ULANG]`, hook > 12 kata, CTA kosong, hashtag > 5, emoji di setiap baris, em dash, sapaan tidak konsisten, naskah video hilang, durasi > maksimum, angka yang tidak ada di data klien.

**Tanpa AI**: `templateCopy` membuat kerangka jujur bertanda `[TULIS ULANG]` dengan lint "wajib dibenahi" — tidak pernah berpura-pura jadi copy final.

## Review

Laci slot di Kalender: Setujui → `copy_status=approved`, slot `ready`, gate internal_qc approved. Minta revisi → catatan wajib, `copy_status=changes`; opsi "Revisi oleh Copywriter" langsung menulis ulang dengan catatan itu.

## Akses

- Strategi: owner (menu), API juga menerima tim yang ditugaskan untuk otomasi.
- Kalender, slot, copy, review, contoh tulisan (tambah): owner + tim yang ditugaskan (`can_work_on`). Hapus/tandai contoh: owner.
- Klien tidak melihat draf copy; yang tampil ke klien hanya feed/desain di tahap review klien.

## Prototipe (artifact v39)

Strategi → sub "Agent Strategi & Copy": susun, haluskan tema dengan AI (Claude lewat izin sample), sunting, setujui → mengisi grid Feed 15 slot (slot yang sedang direview/disetujui klien tidak disentuh) + event Kalender berlabel pilar. Copywriter per slot / semua slot, contoh tulisan, antrean review (juga di Tugas → Review & revisi). Copy disetujui mengisi caption feed.
