# Learning Log: Retail Advertising Design & Photo Compositing

Aturan: sebuah teknik hanya boleh disebut "teruji" bila ada file uji di `examples/` dan
hasilnya sudah dilihat. Status: **Teruji** (berhasil dipakai), **Teruji sebagian**
(berhasil dengan batasan yang dicatat), **Belum teruji** (jangan diklaim).

## 14 Des 2026: pembentukan skill

Sumber: 3 tangkapan layar iklan ritel dari SC (promo headline 3D, promo member dengan
headline diagonal + tangan memegang HP, promo keranjang belanja beli 2 gratis 1).
Diambil hanya prinsipnya; semua uji memakai merek, produk, harga dan tanggal fiktif.

### Prinsip yang diambil dari referensi
| Ref | Prinsip | Dipakai di |
|---|---|---|
| 01 | Headline sebagai visual utama: extrusion tebal, outline gelap berlapis, isi gradasi terang→hangat, bayangan jatuh | Teknik 1–3, contoh 01–02 |
| 02 | Headline miring di bidang diagonal, objek nyata berinteraksi dengan manusia, objek melewati bingkai | Teknik 7–9, contoh 03 |
| 03 | Produk dikelompokkan dalam wadah (keranjang), nama + harga per produk di kartu, mekanisme besar di atas, periode jelas | Teknik 5, 8, 10, contoh 02 |

### Uji praktik

| # | File | Teknik | Hasil |
|---|---|---|---|
| 01 | examples/01-harga-coret-3d.jpg (poster.html) | 1, 2 (SVG), 3, 4, 5 (podium), 6, 7, 8 pola A, 10 | v1 gagal: sushi melayang di luar podium, bayangan kontak tertutup. v2: podium diturunkan & diperlebar, produk ditata ulang, drop-shadow → lulus. Thumbnail 216 px: headline & harga terbaca. |
| 02 | examples/02-keranjang-beli2gratis1.jpg (cart.html) | 1, 2 (CSS 2 lapis), 3, 5 (keranjang), 7 (diagonal + sinar), 8 pola B, 10 | v1 gagal (`02-v1-gagal.jpg`): headline jadi gelap karena text-shadow di elemen background-clip:text; produk terlalu tinggi, tidak terasa di dalam keranjang. v2: dua lapis headline, produk diturunkan, tapi kisi depan terlalu pekat dan buah menutup label NUGET/BAKSO. v3: kisi opacity 0,22, buah ke sisi, label di atas kemasan → lulus. |
| 03 | examples/03-member-diagonal.jpg (member.html) | 1 (diagonal), 7 (pita), 8 pola C, 9 (objek keluar bingkai), 10 | v1 gagal (`03-v1-gagal.jpg`): teks dan pita diputar terpisah, baris pertama keluar pita ke latar ungu (kontras rendah). v2: teks di dalam pita, tapi kupon menabrak daftar manfaat. v3: kupon dipindah → lulus. |
| — | scripts/isolate.py pada apple/orange/food-1 | 4 | Isolasi bersih untuk objek tunggal. Foto berisi beberapa objek (sushi) hanya tertangkap sebagian (cakupan 17,6%), perlu dicek manual. |

### Status per teknik
| # | Teknik | Status | Catatan |
|---|---|---|---|
| 1 | Advanced typography engineering | Teruji | 3 desain, termasuk diagonal |
| 2 | 3D text & dimensional effects | Teruji | SVG dan CSS; belum Illustrator/Blender |
| 3 | Gradient & outline | Teruji | |
| 4 | Photo masking & object isolation | Teruji sebagian | Objek tunggal bersih; belum diuji rambut, kaca/plastik bening, tangan |
| 5 | Realistic product compositing | Teruji sebagian | Podium & keranjang OK; produk = kemasan vektor + buah foto, belum foto kemasan asli klien |
| 6 | Lighting & shadow integration | Teruji sebagian | Arah bayangan & mirror OK; jeruk di 02 masih punya sisi gelap yang tidak cocok; belum ada relighting sungguhan |
| 7 | Background manipulation | Teruji | Radial, sinar, bokeh, diagonal, podium |
| 8 | Commercial advertising composition | Teruji | Pola A, B, C |
| 9 | Visual hook development | Teruji sebagian | Kata promo, kelimpahan, diagonal, pop-out orang teruji; tangan memegang produk baru BELUM |
| 10 | Promotional information hierarchy | Teruji | 7 tingkat di contoh 01–02 |

### Belum teruji / batasan jujur
- **Interaksi tangan/manusia dengan objek (prinsip ref 02).** Tidak ada foto tangan/orang
  berlisensi di container (host Unsplash/Pexels diblokir). Butuh foto dari klien atau SC.
  Sampai diuji, PICEL tidak mengklaim bisa membuat komposit tangan memegang HP yang realistis.
- **Foto sumber resolusi rendah.** Aset uji 425–653 px; tampak lembek bila diperbesar.
  Untuk klien minta foto ≥ 1500 px.
- **Relighting** (mengubah arah cahaya di dalam foto) tidak bisa dengan alat gratis
  yang ada; hanya mirror + penyesuaian tonal.
- **Teks di atas tepi bidang** (contoh 02: kata "pilihan" di subjudul jatuh di tepi kuning)
  masih terjadi; ditambahkan ke QC.
- **Cetak (CMYK, bleed, 300 dpi)** belum diuji untuk skill ini.

### Pelajaran yang jadi aturan
1. Jangan beri `text-shadow` pada teks berisi gradasi (`background-clip:text`); pakai 2 lapis.
2. Putar pita dan teksnya dalam satu wadah.
3. Kisi/dinding depan wadah ≤ 0,25 opacity, dan label produk tidak boleh tertutup.
4. Tabrakan elemen miring hanya terlihat setelah render: selalu render dan lihat.
5. Selalu cek thumbnail 20% sebelum menyatakan lulus.

## 14 Des 2026: revisi dari masukan SC

Masukan: (1) gambar 2 latar biru masih "tempel-tempelan", (2) harga terlalu ke samping,
(3) tipografi sudah oke tapi kurang variatif, semuanya miring ke kiri (naik ke kanan).

| Masukan | Penyebab yang ditemukan | Perbaikan | File |
|---|---|---|---|
| Tempel-tempelan | Campur kemasan vektor datar + buah foto; jeruk bersisi gelap; keranjang tanpa kaki/roda (ternyata hilang karena bug SVG, lihat bawah); tidak ada AO | Semua isi jadi ilustrasi 3D satu gaya (sisi atas & samping searah cahaya, kilap), AO di dalam keranjang, bayangan bibir ke produk, roda + lantai + bayangan lantai, cahaya global | `02-v3-tempelan.jpg` → `02-keranjang-beli2gratis1.jpg` |
| Harga ke samping | Label di pinggir kanvas, jauh dari produk | Label menumpang tepi keranjang dengan ekor penunjuk ke produknya, tidak menutup nama | contoh 02 |
| Semua miring kiri | Ketiga headline diputar ke arah yang sama | 01 turun ke kanan (+4°) dengan pita & badge berlawanan; 02 lurus melengkung (SVG textPath); 03 tetap naik ke kanan (−10°) dengan kupon berlawanan (+7°) | 01, 02, 03 |
| (temuan sendiri) | Jeruk di contoh 01 juga bersisi gelap | Diganti apel kedua yang lebih kecil & sedikit digelapkan (kedalaman) | contoh 01 |

Bug teknis baru: di SVG inline dalam HTML, `stroke-linecap=round/>` tanpa kutip membuat
nilai atribut menjadi "round/" dan elemen tidak tertutup, sehingga semua elemen setelahnya
(gagang, kaki, roda keranjang) tidak tampil tanpa pesan error. Aturan: selalu beri kutip.

Uji perbaikan foto bersisi gelap (angkat bayangan per kolom + samakan rona HSV) gagal:
hasil kusam/kehijauan. Status teknik 6 tetap "teruji sebagian"; aturan: tolak sumber seperti itu.

Status SC atas revisi ini: menunggu tinjauan.

## 14 Des 2026: uji kemampuan praktik (4 tes, brand Semua Ada Toserba)

Aset asli klien dari arsip SC: maskot NING ADA, wordmark font SemuaAda, motif, foto TOLING &
toko. Warna hanya #710014 + #F7F1ED beserta turunan gelap/terangnya (extrusion & gradasi).
Font Libre Franklin + Poppins (fontsource, OFL). Hasil & versi gagal: project files
`agen-suspendcy/picel-uji-kemampuan/` (aset klien TIDAK disimpan di repo).

| Tes | v1 gagal karena | Teknik yang kurang | Perbaikan |
|---|---|---|---|
| 1 Tipografi 3D "SERBA Rp5.000" | Angka keluar kanvas; extrusion marun hilang di latar marun | Cek lebar setelah render; outline luar terang pemisah | Ukuran 360→290, outline stiker krem 44 px |
| 2 Compositing NING ADA di bak TOLING | Headline menimpa spanduk asli "SERBA 5000"; logo dobel | Aturan teks vs tulisan dalam foto | Foto di atas, teks di panel marun; logo foto saja |
| 3 Layout promo TOLING | Harga Rp5.000 di tiap kartu berulang; isolasi keranjang gagal | Fallback kartu foto; aturan promo serba-harga | Harga cukup di hook; kartu foto bersudut bulat |
| 4 Adaptasi 3 referensi | Kepala pembeli tidak keluar bingkai; headline terpotong kiri | Pop-out dengan transform identik; overflow SVG | Jendela foto diturunkan, cutout u2net_human_seg di atasnya |

Skor akhir (1–5): brand / tipografi / komposisi / hook / compositing / keterbacaan / orisinalitas / teknis
- Tes 1: 5 / 5 / 4 / 4 / – / 5 / 4 / 5
- Tes 2: 4 / 3 / 4 / 4 / 3,5 / 5 / 4 / 4
- Tes 3: 5 / 4 / 4 / 4 / 2 / 4 / 4 / 4
- Tes 4: 5 / 4 / 3,5 / 4,5 / 4 / 4 / 4 / 4

Status berubah: interaksi manusia–objek (prinsip ref 2) Belum teruji → **Teruji sebagian**
(pop-out orang asli dari foto toko; komposit tangan baru memegang produk masih belum).
Teknik 5 compositing ke foto nyata: Teruji sebagian (objek CG di foto siang mendung; belum
di cahaya keras matahari langsung). Isolasi objek berjaring: GAGAL (dicatat sebagai batasan).

## Format entri berikutnya
```
## <tanggal>: <klien/uji>
Teknik: <#>  File: <path>
Hasil: <lulus/gagal + apa yang terlihat>
Perubahan status: <teknik> Belum teruji → Teruji sebagian/Teruji
Aturan baru: <bila ada>
```
