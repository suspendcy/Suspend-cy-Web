# Project engine

Registry proyek (`pc_projects/{ID}`) dan entitasnya di database Studio. Kode = bagian `pc*` di `js/studio.js` artefak Studio.
Skema tiap entitas: `shared/schemas/`.

| Koleksi | Isi |
|---|---|
| `pc_projects/{ID}` | identitas proyek, jenis client/internal, status, KPI, prioritas, agen, repo yang dipetakan |
| `pc_kb/{itemId}` | butir knowledge base (bagian, kategori, sumber, versi, menggantikan) |
| `pc_refs/{refId}` | referensi kreatif |
| `pc_convos/{convId}` + `pc_convo_raw/{convId}__{n}` | percakapan: ringkasan + teks asli per potongan |
| `pc_deliverables/{id}` | deliverable + riwayat versi |
| `pc_decisions/{id}` | log keputusan |
| `pc_activity/{id}` | log aktivitas |
| `pc_portfolio/{id}` | studi kasus portofolio |
| `pc_sync/{eventId}` | log sinkron |
| `tasks/{id}` (sudah ada) | + `projectId` |

Semua koleksi `pc_*` hanya bisa dibaca/ditulis admin (Owner).

## Status tugas
Backlog → To Do → In Progress → Review → Revision → Approved → Completed → Archived. Approved hanya oleh Owner.

## Kategori knowledge
`verified_fact`, `approved_decision`, `client_preference`, `creative_reference`, `working_assumption`, `outdated`, `pending_confirmation`.
Saran yang belum disetujui tidak pernah menjadi `approved_decision`. Butir yang digantikan menjadi `outdated` dan tetap disimpan.
