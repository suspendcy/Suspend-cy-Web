# Mengambil konteks proyek

Urutan yang dipakai Claude Code dan agen Studio (`pcContext(ID)`):

1. `pc_projects/{ID}`: identitas, status, prioritas, KPI.
2. `pc_kb` dengan `projectId == ID` dan kategori `verified_fact`, `approved_decision`, `client_preference`, `creative_reference`.
   Butir `working_assumption` dan `pending_confirmation` ditampilkan dengan tanda, bukan sebagai pegangan. `outdated` diabaikan.
3. `pc_decisions` terbaru (dampak ke pekerjaan berikutnya).
4. `pc_refs` yang relevan dengan jenis tugas (desain → visual/tipografi/layout; video → video/motion/grading).
5. `pc_convos` terkait + feedback klien terakhir.
6. `tasks` dan `pc_deliverables` yang masih terbuka.

Jika ada yang bertentangan: pakai fakta/keputusan sah terbaru, sebut yang lama sebagai riwayat.
