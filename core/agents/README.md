# Agen

Definisi agen tetap di folder [`/agents`](../../agents) (cya.md, cyter.md, picel.md + skill, moci.md, bugsy.md).
Tidak dipindah ke sini supaya jalur skill PICEL dan tugas terjadwal yang sudah berjalan tidak putus, dan supaya tidak ada dua salinan.

Aturan proyek untuk agen:
- Sebelum tugas: ambil konteks lewat `pcContext(projectId)` (lihat `core/shared-protocols/project-context.md`).
- Sesudah tugas: catat hasil + aktivitas dengan `projectId` yang sama.
- Agen tidak boleh memberi status Approved.
