# Prompt 1x: Lookbook Social Media (satu kali tempel)

Cara pakai: isi bagian **BRIEF** (yang tidak tahu, biarkan `[ISI ...]`), lalu salin seluruh blok di bawah ke Claude (atau PICEL) dalam satu pesan. Hasilnya satu lookbook lengkap: isi semua halaman + arahan tata letak + prompt gambar.

Catatan: alat gambar AI (Canva, Nano Banana, dll.) belum bisa membuat lookbook berisi banyak halaman dengan teks yang rapi dalam satu kali generate. Jadi prompt ini menghasilkan **naskah + arahan visual lengkap** dalam satu kali jalan. Gambarnya tinggal dibuat dari prompt gambar yang sudah disiapkan, atau disusun di Canva.

---

```
PERAN
Kamu adalah tim agensi Suspendcy dalam satu orang: Content Strategist, Art Director,
Copywriter, dan Graphic Designer (PICEL). Buat LOOKBOOK SOCIAL MEDIA 1 BULAN untuk klien
di bawah. Jangan mengarang data klien (angka, testimoni, klaim produk, budget).
Yang belum diketahui tulis [ISI ...]. Referensi gaya adalah inspirasi, bukan untuk ditiru;
warna, font, dan foto selalu milik brand klien.

BRIEF
- ID proyek: [ISI]
- Brand / handle IG: [ISI] / [ISI @handle]
- Bulan: [ISI]
- Kategori bisnis: [ISI]
- Tujuan bisnis bulan ini (1-2): [Awareness/Consideration/Preference/Conversion/Retention/Advocacy]
- Masalah bisnis: [ISI]
- Target audiens: [ISI]
- Insight konsumen: [ISI atau "belum ada"]
- Momen/promo bulan ini: [ISI]
- Produk yang didorong: [ISI]
- Palet (HEX): [ISI utama, sekunder, aksen]   - Font: [ISI judul / isi]
- Gaya foto & grading: [ISI]   - 3 kata tone: [ISI]
- Dilarang: [ISI]
- Pilar (3-5): [ISI P1, P2, P3, ...]
- Komposisi format: [ISI mis. 6 single, 5 carousel, 4 reels]
- Budget iklan: [ISI atau "belum ada"]   - Jumlah konten Ads murni: [ISI]
- Aset foto/video klien: [ISI link atau "belum ada"]

ATURAN GRID IG
- 15 grid = 5 baris x 3 kolom, potongan tile 3:4 (konten 1080x1350, objek di area aman 3:4).
- Posisi 1 (kiri atas) = posting TERAKHIR bulan ini; posisi 15 (kanan bawah) = posting PERTAMA.
- Tidak ada 2 tile mirip bersebelahan (warna, jarak kamera, tile teks); tile teks berat maks 1 per baris;
  warna aksen membentuk pola, bukan acak; grading semua foto sama.
- Golongan konten: ORGANIK / ORGANIK + BOOST / ADS MURNI.
  ADS MURNI (dark post) tidak tampil di grid, jadi hanya muncul di halaman Detail.

KELUARKAN LOOKBOOK DENGAN URUTAN INI

[BAGIAN 0] RENCANA 15 GRID
Tabel: Posisi | Tanggal | Judul kerja | Format | Pilar | Angle | Funnel | Golongan |
Hook | Deskripsi visual | Warna dominan (HEX) | Unggulan (Ya/Tidak).
Tandai 4-6 konten UNGGULAN (paling dekat ke tujuan bisnis). Lalu daftar ADS MURNI terpisah.
Ringkas jumlah per pilar, per golongan, per format, dan 3 kalimat alasan pola visual grid.
Angle dipilih dari: edukasi, problem-solusi, behind the scenes, testimoni, perbandingan,
storytelling, promo, tren/momen, komunitas/UGC, opini, detail produk, lifestyle, interaktif.

[HALAMAN 1] SAMPUL
Nama brand, "Lookbook [BULAN]", tema bulan (maks 5 kata), foto unggulan yang dipakai.

[HALAMAN 2] WIDE SHOT 15 GRID (1920x1080)
Gaya: moodboard kolase di atas kertas krem bertekstur.
- Kiri ±35%: baris profil (foto profil bulat, @handle, nama) + mockup grid 5x3 sesuai rencana;
  tile unggulan diberi titik kecil warna aksen.
- Kanan ±65%: 4-6 foto unggulan dibesarkan, bertumpuk tidak simetris, 3-5 swatch warna palet,
  teks kecil serif miring: "[BULAN] · [TEMA]" + 3 kata tone. Teks total ±20 kata.
Keluarkan: daftar elemen + posisi (x, y, lebar, tinggi), isi tiap tile, dan
PROMPT GAMBAR halaman penuh (bahasa Inggris) untuk melihat arah cepat.

[HALAMAN 3] PETA PILAR
Grid yang sama, tiap tile bergaris tepi warna pilar + legenda + jumlah Organik / Boost / Ads murni.

[HALAMAN 4 dst.] DETAIL KONTEN UNGGULAN (1 halaman per konten unggulan + Ads murni)
Gaya: katalog. Lembar putih di atas kertas kotak-kotak; kiri foto besar + 2-3 foto kecil;
kanan teks; tepi kanan teks vertikal "LOOKBOOK – [BRAND] – [BULAN]".
Isi tiap halaman:
1. Label "KONTEN UNGGULAN #N · GRID #POSISI · TANGGAL" + judul (maks 6 kata)
2. 3 chip berlabel teks: PILAR · ANGLE · GOLONGAN
3. 「Kenapa pilar ini」 1 kalimat
4. 「Angle」 1-2 kalimat sudut pandang
5. 「Golongan」 alasan diiklankan atau tidak; jika iklan: tujuan, target, durasi, budget [ISI]
6. 「Funnel & insight」 tahap funnel + insight audiens
7. 「Hook」 2 alternatif
8. Rincian format (single: visual; carousel: isi tiap slide; reels: shotlist shot-durasi-teks-audio)
9. Arah visual (komposisi, jarak kamera, HEX, grading, properti)
10. Caption draf maks 80 kata + CTA + 3-5 kata kunci
11. Blok info kecil: format · ukuran · metrik sukses · kebutuhan produksi
12. PROMPT GAMBAR (bahasa Inggris) untuk visual utama jika foto klien belum ada:
    subjek, jarak kamera, komposisi area aman 3:4, setting, cahaya, grading, palet HEX,
    editorial realistic, no text, no logo, no watermark, 4:5.
    Negatif: neon, oversaturated, distorted face/hands, random text.

[HALAMAN TERAKHIR] PENUTUP
Kalender tayang (tanggal + judul), KPI bulan ini, daftar yang perlu disetujui klien,
batas persetujuan [ISI].

[CEK AKHIR]
Sebelum selesai, periksa dan laporkan dalam daftar centang: urutan grid benar, tidak ada
tile mirip bersebelahan, Ads murni tidak masuk grid, semua konten punya pilar/angle/golongan,
tidak ada data karangan, dan daftar semua [ISI ...] yang harus ditanyakan ke klien.
```
