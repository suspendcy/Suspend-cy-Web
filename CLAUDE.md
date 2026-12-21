# SUSPEND-CY — aturan untuk sesi Claude Code

Repo ini **bukan** tempat aplikasi Studio berjalan. Suspendcy Studio adalah artefak claude.ai
(`https://claude.ai/artifact/1p8ijPdVrNu4JKqMjUKcUr`, file `index.html`, `css/studio.css`, `js/data.js`, `js/studio.js`).
Sumber kebenaran semua data klien = **database Studio**. Repo ini menyimpan protokol, skema, definisi agen, dan konteks per proyek.

## Sebelum mengerjakan apa pun untuk klien
1. Tentukan **ID proyek** dari perintah (mis. `SEMUA-ADA: buat kampanye Januari`). Daftar ID: `projects/README.md`.
   Kalau perintah tidak jelas milik proyek mana, **tanya**. Jangan menebak.
2. Baca `projects/<ID>/CLAUDE.md`.
3. Ambil konteks terbaru dari database Studio (koleksi `pc_*` dengan `projectId == <ID>`), lihat `core/shared-protocols/project-context.md`.
   Pakai hanya butir berkategori Fakta terverifikasi, Keputusan disetujui, Preferensi klien, Referensi kreatif sebagai pegangan.
4. **Jangan pernah memuat atau menyebut data proyek lain.**

## Sesudah bekerja
Catat ke database Studio memakai protokol `core/sync-engine/README.md`: instruksi baru, tugas, deliverable, keputusan, aktivitas.
Setiap catatan wajib membawa `projectId` dan `eventId` unik. Status sinkron harus jujur (jangan menulis Synced kalau data belum tersimpan).

## Aturan tetap
- Tidak ada Supabase, API berbayar, GitHub Actions, atau deploy otomatis.
- Perubahan Studio selalu ditunjukkan ke Owner (SC) dulu sebelum dipasang.
- Tidak mengarang data klien: yang belum diketahui ditulis `[ISI ...]`.
- Hanya Owner yang boleh memberi status Approved, menerbitkan portofolio, menekan Lunas, posting, atau menghapus data.

## Perintah khusus
- `LOOKBOOK <ID> <Bulan Tahun> [IG:@handle] [FOOTAGE:<link>] [CETAK:A4|A3]` → buat lookbook social media 1 bulan secara otomatis
  dari data proyek, analisis CYA, IG, dan footage; keluaran Canva + PDF + JPEG siap cetak. Ikuti `shared/templates/lookbook/README.md`. Hasil = Draft.
