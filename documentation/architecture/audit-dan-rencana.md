# Usulan: Pusat Proyek Klien di Suspendcy Studio

Tanggal: 17 Des 2026 · Status: **usulan, belum ada yang diubah di Studio atau database**

## 1. Hasil inspeksi (apa yang sudah ada)

| Hal yang diminta dicek | Kondisi sebenarnya |
|---|---|
| Frontend | Studio = artefak claude.ai (bukan repo). HTML + JavaScript biasa, tanpa framework. File: `index.html`, `css/studio.css`, `js/data.js`, `js/studio.js` (±2,4 MB, satu IIFE). |
| Backend | Tidak ada server sendiri. Semua lewat **database artefak** (dokumen + koleksi, dengan aturan akses). Ini satu-satunya lapisan data pusat. |
| Database | Koleksi yang dipakai: `clients`, `tasks`, `events`, `feeds`, `plans`, `current`, `requests`, `finance`, `activity`, `settings`, `mockups`, `cy_projects`, `cy_records`, `agents`, `agent_kb`, `company_kb`, `handoffs`, `audit_log`, `portal/{uid}`, `work/{uid}`, `access`, `leads`, `public`. Isi saat ini: **1 klien (Cicya)**, `cy_projects` kosong. |
| Autentikasi | Akun claude.ai. Owner = admin. Klien = akun portal (level *view*). Tidak ada login tim (staf = agen AI). |
| Otorisasi | 10 aturan db. Akar database **hanya admin**. Klien hanya bisa membaca `portal/{dirinya}`, yang ditulis owner. |
| Agen AI | Cya, Cyter, PICEL, MOCI, BUGSY di menu Tim. Data agen di `agents`, `agent_kb`, `handoffs`. Definisi di repo `agents/*.md`. |
| Ruang kerja klien | Sudah ada per klien: tab Brand Kit & Brief, Feed Mockup, Mockup 3D, Tugas, Jadwal, Keuangan, Social media. |
| Portal klien | Sudah ada: owner membuat **salinan bersih** (`clpSnap`) ke `portal/{uid}`; klien membaca salinan itu, tidak pernah membaca data internal. |
| Portofolio publik | Sudah ada: daftar `site.portfolio` di Pengaturan, tampil di landing lewat `public/site` (hanya item `visible`). Belum terhubung ke proyek. |
| Repo GitHub | `suspendcy/Suspend-cy-Web` berisi definisi agen + kumpulan skill. Tidak ada repo per klien. |

**Temuan keamanan:** salinan portal sekarang memakai *daftar larangan* (menghapus `notes`, `margin`, `cost`, dll.). Kalau nanti ditambah field internal baru, field itu ikut bocor ke klien. Usulan: ganti ke **daftar izin** (hanya field bertanda "untuk klien" yang ikut).


## 1b. Peta: yang diminta vs yang sudah ada

| Diminta | Sudah ada | Yang kurang |
|---|---|---|
| Registry proyek + ID unik | `clients` (ID acak), flag `internal` | ID tetap (SENSA, dll.), jenis Internal, 10 proyek |
| Knowledge base | Brand Kit & Brief per klien, `agent_kb` per agen | KB per proyek, 7 kategori, versi + "menggantikan" |
| Referensi kreatif | `brand.refs` (gambar brand kit) | Kategori, alasan, arah kreatif, tugas terkait |
| Arsip percakapan | chat agen (`agentchats`) | Arsip asli + ringkasan, impor Claude Chat, sumber |
| Tugas | `tasks` (status sederhana), `cy_projects`, `handoffs` | `projectId` wajib, 8 status, dependensi |
| Deliverable | Feed Mockup slot, hasil agen di handoff | Pustaka deliverable + versi terkunci setelah disetujui |
| Keputusan | catatan 👍/👎 Owner di agen | Log keputusan terstruktur |
| Aktivitas / audit | `activity`, `audit_log` | `projectId` + sumber |
| Sinkron | tidak ada | Seluruhnya (log, anti-duplikat, status, coba lagi) |
| Portal klien | ada (salinan bersih per akun) | Daftar izin, deliverable disetujui, dokumen klien |
| Portofolio | daftar portofolio landing | Studi kasus dari proyek + status + izin |

## 1c. Keterbatasan teknis (jujur)

1. **Claude Chat tidak bisa sinkron otomatis.** Jalan keluarnya impor/tempel (lihat bagian 5).
2. **Agen hanya bekerja saat Studio dibuka** di browser Owner. Tidak ada server yang berjalan sendiri.
3. **"Claude Code" yang bisa menulis ke database** adalah sesi Claude yang punya tool artefak (seperti thread proyek ini). Claude Code di laptop tanpa koneksi ke akun claude.ai tidak bisa menulis langsung; ia menulis file `proyek/<ID>/sync/*.json` di repo, lalu tugas terjadwal memasukkannya.
4. **Batas akses antar-agen dijaga kode, bukan server** (bagian 4b).
5. **Ukuran dokumen database terbatas**, jadi teks percakapan panjang dipotong per bagian; file besar (video) disimpan sebagai tautan (Drive) + metadata, bukan diunggah.
6. **PICEL/MOCI tidak merender video atau desain final sendiri** di Studio; mereka menghasilkan brief, konsep, storyboard, copy. File akhir dicatat sebagai deliverable (tautan/unggahan).
7. Tidak ada kredensial baru yang dibutuhkan untuk fase 1-6. GitHub memakai akses yang sudah ada.

## 2. Prinsip

1. **Satu sumber kebenaran = database Studio yang sudah ada.** Tidak ada Supabase, API berbayar, GitHub Actions, atau database kedua.
2. **Proyek klien menempel ke data klien yang ada**, bukan menggantikannya. Tugas tetap di `tasks`, pekerjaan Cya tetap di `cy_projects`. Hanya ditambah `projectId`.
3. Semua data proyek **admin-only**. Klien hanya melihat salinan portal yang disaring daftar izin.
4. Setiap catatan membawa `projectId` yang divalidasi ke registry. Tanpa ID yang sah, catatan masuk antrean **Perlu Ditinjau**, tidak ditebak.

## 3. Struktur data (koleksi baru, semua admin-only)

```
Studio DB
├─ pc_projects/{ID}          Registry: SENSA, SKINVEST, ... (identitas, jenis client/internal, status, KPI, agen, repo yang dipetakan)
├─ pc_kb/{itemId}            Knowledge base: tiap butir punya projectId, bagian (profil, positioning, persona, tone, larangan, ...), kategori (7 jenis, lihat bawah), sumber, tanggal, versi, dan "menggantikan" butir lama
├─ pc_refs/{refId}           Referensi kreatif (kategori, file/URL, alasan relevan, arah kreatif, sumber, tugas terkait)
├─ pc_convos/{convId}        Percakapan: sumber, judul, waktu, ringkasan, topik, instruksi, feedback, keputusan, aksi
│   └─ pc_convo_raw/{convId}__{n}   Teks asli, dipotong per bagian (teks asli tidak pernah dibuang)
├─ pc_deliverables/{id}      Deliverable + riwayat versi (draf → revisi → disetujui → final; versi disetujui tidak bisa ditimpa)
├─ pc_decisions/{id}         Log keputusan (keputusan, alasan, tanggal, sumber, penanggung jawab, dampak)
├─ pc_activity/{id}          Log aktivitas per proyek
├─ pc_portfolio/{id}         Studi kasus portofolio (Draft → Internal Review → Approved → Published → Archived)
└─ pc_sync/{eventId}         Log sinkron: sumber, tujuan, projectId, jenis, waktu, status (Synced/Pending/Failed/Needs Review), error
tasks/{id}                   (sudah ada) + projectId, status 8 tahap, dependensi, percakapan/referensi terkait
cy_projects/{id}             (sudah ada) pekerjaan/kampanye di dalam proyek klien + projectId
portal/{uid}                 (sudah ada) salinan bersih untuk klien, kini pakai daftar izin
```

**7 kategori knowledge:** Fakta terverifikasi · Keputusan disetujui · Preferensi klien · Referensi kreatif · Asumsi kerja · Informasi usang · Menunggu konfirmasi. Saran yang belum disetujui selalu masuk *Asumsi kerja* atau *Menunggu konfirmasi*, tidak pernah dianggap keputusan klien. Kalau ada yang bertentangan, agen memakai fakta/keputusan terbaru yang sah; butir lama otomatis jadi *Informasi usang* dan tetap tersimpan.

Status tugas: Backlog → To Do → In Progress → Review → Revision → Approved → Completed → Archived. Hanya Owner yang bisa memberi **Approved** (agen tidak bisa).

ID event sinkron = gabungan sumber + ID asli (mis. `gh:Suspend-cy-Web:pr:20`). Kirim ulang event yang sama tidak membuat duplikat.

## 4. 10 proyek

| # | Proyek | ID | Jenis | Catatan |
|---|---|---|---|---|
| 1 | SENSA Styling & Decoration | SENSA | Klien | baru |
| 2 | Suspendcy Marketing Kit | SUSPENDCY-MARKETING-KIT | **Internal** | tidak punya portal klien |
| 3 | SKINVEST.ID | SKINVEST | Klien | |
| 4 | Dr. Adrian (Skinvest), personal branding | DR-ADRIAN | Klien | terhubung ke SKINVEST, data tetap terpisah |
| 5 | Marquine Jewellery | MARQUINE | Klien | |
| 6 | The Prince Jewellery | THE-PRINCE | Klien | |
| 7 | Semua Ada Toserba | SEMUA-ADA | Klien | data lama dihapus 8 Des; ringkasan cadangan bisa dipulihkan sebagai knowledge base |
| 8 | Ada Grosir | ADA-GROSIR | Klien | |
| 9 | Ecestic | ECESTIC | Klien | |
| 10 | Filsafat UKWMS | FILSAFAT-UKWMS | Klien | sudah ada hasil latihan PICEL (carousel Canva) |

Semua dibuat kosong dengan isian `[ISI ...]`. Tidak ada data yang dikarang.

## 4b. Hak akses dan isolasi proyek

| Pengguna | Boleh membaca | Ditegakkan di |
|---|---|---|
| Owner (Jossie) | semua proyek | aturan database (admin) |
| Agen AI | hanya proyek dari tugas yang sedang dikerjakan | kode Studio (`pcContext(ID)` menolak tanpa ID yang sah) |
| Klien | hanya `portal/{akunnya}` | **aturan database**, jadi tidak bisa ditembus dari browser |
| Publik | hanya portofolio berstatus Published | aturan database (`public`) |

Catatan jujur: database artefak hanya punya tiga tingkat akses (lihat, interaksi, admin) dan agen berjalan di browser Owner. Jadi batas **klien** dan **publik** dijaga oleh server (aman), sedangkan batas **antar-agen** dijaga oleh kode Studio. Untuk Studio dengan satu Owner dan tanpa login tim, ini cukup; kalau nanti ada staf manusia, perlu tingkat akses tambahan.

Setiap tugas, percakapan, deliverable, referensi, dan eksekusi agen wajib membawa `projectId`. Catatan tanpa ID sah ditolak dan masuk antrean *Perlu Ditinjau*.

## 4c. Ruang Portofolio

- Deliverable yang **Approved/Final** dari proyek bisa diajukan jadi studi kasus (nama klien, kategori, deskripsi, tantangan, strategi kreatif, eksekusi, hasil, aset visual, sebelum-sesudah, timeline, kontribusi agensi).
- Tidak pernah terbit otomatis. Alur: Draft → Internal Review → Approved (Owner, setelah izin klien dicatat) → **Published** (Owner menekan Terbitkan; baru saat itu disalin ke daftar portofolio landing yang sudah ada) → Archived.
- Hanya aset yang disetujui dan field yang ditandai publik yang ikut. Hasil berupa angka hanya diisi dari data nyata.

## 5. Sinkronisasi (jujur soal apa yang bisa otomatis)

| Sumber | Bisa otomatis? | Cara |
|---|---|---|
| **Claude Code** (thread proyek ini, sesi cloud) | **Ya** | Sesi Claude Code bisa membaca dan menulis database Studio lewat tool artefak. Protokol: file `proyek/<ID>/CLAUDE.md` di repo menyebut ID proyek + aturan. Sesi membaca konteks terbaru sebelum bekerja, lalu mencatat instruksi, hasil, tugas, dan aktivitas ke `pc_*` dengan event ID unik. |
| **Claude Chat** (claude.ai biasa) | **Tidak otomatis.** Tidak ada API resmi yang mengirim isi chat ke aplikasi lain. | (a) **Impor percakapan** di Studio: tempel teks atau unggah file ekspor (Settings → Export data), pilih proyek, Studio menyimpan teks asli + ringkasan. (b) Di chat, minta Claude membuat "paket sinkron" (format JSON tetap) lalu tempel di Studio. Status tetap *Pending* sampai benar-benar tersimpan. |
| **GitHub** | Semi-otomatis, tanpa Actions | Repo dipetakan **eksplisit** per proyek (registry). Tugas terjadwal Claude yang sudah ada (cek 12.00 & 21.00 WIB) ditambah: ambil commit/PR/issue repo yang dipetakan → catat ke `pc_sync` + `pc_activity`. Repo yang tidak dipetakan diabaikan. |
| **Agen di Studio** | Ya | Agen membaca konteks proyek dari `pc_*` sebelum kerja, mencatat hasil sesudahnya. |

Error sinkron tidak pernah dibuang: masuk `pc_sync` berstatus Failed + pesan error + tombol **Coba lagi**.

## 6. Agen

- **Cya**: membaca semua proyek, mengenali apakah instruksi milik proyek lama atau baru (cocokkan nama/ID; kalau ragu, tanya Owner), mengubah instruksi jadi tugas, membagi ke agen, mencatat feedback, keuangan per proyek, laporan.
- **PICEL**: sebelum mendesain, memuat brand guideline, palet, tipografi, referensi visual, desain yang disetujui, dan larangan dari proyek itu saja.
- **MOCI**: memuat referensi video, arah kreatif, naskah, shotlist, color grading, subtitle, musik, dan riwayat revisi dari proyek itu saja.
- Satu fungsi bersama `pcContext(ID)` dipakai semua agen, jadi tidak ada versi data klien yang berbeda-beda per agen. Konteks proyek lain tidak pernah ikut dimuat.

## 7. Tampilan di Studio (tanpa menu baru)

- **Klien → daftar proyek**: kartu 10 proyek (status, progres, tugas aktif, menunggu persetujuan, status sinkron). Filter Klien / Internal.
- **Ruang kerja per proyek**: tab baru **Ringkasan**, **Knowledge base**, **Referensi**, **Percakapan**, **Deliverable**, **Keputusan**, **Aktivitas**, ditambah tab lama (Brand Kit, Feed, Tugas, Jadwal, Keuangan).
- Pola Notion + Linear + Drive: sidebar kiri berisi 10 proyek (lompat cepat + pencarian + filter), halaman ringkasan proyek, garis waktu aktivitas, panel "terkait" (tugas, referensi, keputusan yang menyangkut item yang dibuka). Warna dan gaya Studio tetap (biru navy).
- **Ruang Portofolio**: di menu Bisnis, daftar studi kasus dengan status.
- **Portal klien**: ringkasan, progres, deliverable yang disetujui, konten terkirim, revisi, status persetujuan, dokumen bertanda "untuk klien". Tidak pernah: diskusi internal, instruksi agen, keuangan internal, file kerja, catatan rahasia.

## 7b. Struktur folder SC, dipetakan ke kondisi nyata

Studio berjalan dari artefak claude.ai, bukan dari repo. Jadi struktur folder SC dipakai **di repo `Suspend-cy-Web`** untuk protokol, skema, konteks proyek, dan dokumentasi, sedangkan kode tampilan (`src/`) tetap di file artefak. Tidak ada kode yang diduplikasi.

| Folder SC | Diletakkan di | Isi |
|---|---|---|
| `CLAUDE.md` | repo (akar) | aturan untuk sesi Claude Code: cara mengenali proyek, baca konteks, catat ke database |
| `core/agents/CYA, PICEL, MOCI` | repo, pindahan dari `agents/` yang sudah ada | definisi agen (cya.md, picel.md + skill, moci.md). Cyter & BUGSY ikut di sini |
| `core/project-engine/`, `sync-engine/`, `permissions/`, `shared-protocols/` | repo (dokumen + skema) **dan** artefak (kode) | spesifikasi + aturan; kodenya bagian `pc*` di `js/studio.js` |
| `projects/<ID>/` (10 folder) | repo | `CLAUDE.md` proyek (ID + aturan isolasi), `project.json`, `sync/` (paket sinkron dari Claude Code lokal). **Bukan** salinan data klien: data tetap di database Studio |
| `integrations/claude-chat, claude-code, github, suspendcy-studio` | repo | format paket impor, panduan, pemetaan repo |
| `shared/schemas, templates, utilities` | repo | skema JSON tiap entitas (proyek, KB, referensi, percakapan, tugas, deliverable, keputusan, aktivitas, sinkron), templat brief |
| `documentation/` | repo | dokumen ini + keputusan arsitektur + panduan |
| `src/workspace, client-portal, portfolio` | **artefak Studio** | bagian Ruang Kerja, Portal Client, Ruang Portofolio di `js/studio.js` + `css/studio.css`. Opsional: dipecah jadi `js/workspace.js`, `js/portal.js`, `js/portfolio.js` di artefak yang sama |

Isi repo masuk lewat PR (bisa ditinjau dulu), tidak ada deploy otomatis.

## 8. Tahapan (mengikuti fase SC; tiap fase ditunjukkan dulu sebelum dipasang)

1. **Audit** — selesai, dokumen ini.
2. **Model data pusat** — koleksi `pc_*`, validasi `projectId`, log sinkron, portal pindah ke daftar izin.
3. **10 proyek** — registry + struktur knowledge kosong `[ISI ...]`, tanpa data karangan.
4. **Sinkronisasi** — impor Claude Chat, protokol Claude Code (`proyek/<ID>/CLAUDE.md` di repo), pemetaan GitHub di tugas terjadwal, ID event anti-duplikat, status + coba lagi.
5. **Agen** — Cya/PICEL/MOCI memakai `pcContext`, mencatat tugas + aktivitas, uji konsistensi antar-agen.
6. **Tampilan Studio** — Ruang Kerja (sidebar proyek, cari, filter, garis waktu), Portal Client, Ruang Portofolio.
7. **Uji alur lengkap** — dengan data berlabel `[UJI FIKTIF]` di sandbox, lalu dihapus.

## 8b. Rencana uji (fase 7)

Alur utama: buka proyek SEMUA-ADA di Claude Code → kirim permintaan kreatif → cek konteks yang dimuat benar → dikerjakan PICEL atau MOCI → tugas + deliverable tersimpan → aktivitas tersinkron → buka Studio → muncul di Ruang Kerja SEMUA-ADA → deliverable di proyek yang benar → aset yang disetujui bisa diajukan ke Portofolio.

Ditambah:
- **Isolasi:** ulangi dengan 2 klien lain (mis. MARQUINE dan THE-PRINCE, sama-sama perhiasan); pastikan referensi/palet satu klien tidak muncul di klien lain.
- **Sinkron gagal:** kirim event dengan projectId salah dan dengan data rusak → harus Failed/Needs Review + pesan error, bisa dicoba ulang.
- **Event berulang:** kirim event yang sama 2x → hanya 1 catatan.
- **Akses tanpa izin:** baca sebagai akun klien (tingkat view) → hanya portalnya sendiri; koleksi `pc_*` ditolak server.
- **Update bertentangan:** dua perubahan pada butir knowledge yang sama → yang terbaru dan sah menang, yang lama jadi Informasi usang.

Semua uji memakai data berlabel `[UJI FIKTIF]` dan dihapus sesudahnya. Tiap fase diuji sebelum lanjut, dan yang sudah berjalan (portal Cicya, agen, keuangan) diuji ulang.

## 9. Pertanyaan untuk SC

1. Cicya (klien aktif) tidak ada di daftar 10. Tetap jadi proyek ke-11, atau tidak?
2. Semua Ada Toserba: pulihkan ringkasan cadangan 8 Des sebagai knowledge awal (kategori *Menunggu konfirmasi*), atau mulai kosong?
3. Ada repo GitHub khusus klien? Kalau belum, pemetaan repo dibiarkan kosong.
