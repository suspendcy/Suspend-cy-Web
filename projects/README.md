# Proyek klien

Satu folder per proyek. Folder ini hanya berisi **konteks dan aturan**; data klien tersimpan di database Studio.

| ID | Proyek | Jenis |
|---|---|---|
| `SENSA` | SENSA Styling & Decoration | Klien |
| `SUSPENDCY-MARKETING-KIT` | Suspendcy Marketing Kit | Internal |
| `SKINVEST` | SKINVEST.ID | Klien |
| `DR-ADRIAN` | Dr. Adrian (SKINVEST) — Personal Branding | Klien |
| `MARQUINE` | Marquine Jewellery | Klien |
| `THE-PRINCE` | The Prince Jewellery | Klien |
| `SEMUA-ADA` | Semua Ada Toserba | Klien |
| `ADA-GROSIR` | Ada Grosir | Klien |
| `ECESTIC` | Ecestic | Klien |
| `FILSAFAT-UKWMS` | Fakultas Filsafat UKWMS | Klien |

Cara memberi perintah: awali dengan ID proyek, mis. `SEMUA-ADA: ...`.

`sync/` di tiap folder dipakai sesi Claude Code yang tidak bisa menulis langsung ke database Studio (lihat `integrations/claude-code/`).
