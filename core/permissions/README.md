# Hak akses

| Pengguna | Boleh membaca | Ditegakkan oleh |
|---|---|---|
| Owner | semua proyek | aturan database (admin) |
| Agen AI | proyek dari tugas yang sedang dikerjakan | kode Studio (`pcContext` menolak tanpa projectId sah) |
| Klien | hanya `portal/{akunnya}` | aturan database (view, `portal/{self}`) |
| Publik | portofolio berstatus Published | aturan database (`public`) |

Portal klien dibuat dari **daftar izin** (hanya field bertanda untuk klien). Tidak pernah ikut: diskusi internal, instruksi agen,
keuangan internal, file kerja, catatan rahasia.

Batasan: database artefak hanya punya tingkat view / interact / admin, dan agen berjalan di browser Owner.
Batas klien dan publik dijaga server; batas antar-agen dijaga kode Studio.
