# Teknik Tipografi Iklan Ritel

Tiga teknik di sini dipakai bersama untuk headline promo. Urutan lapisan dari belakang ke depan:
**bayangan jatuh → extrusion (badan 3D) → outline tebal → isi gradasi → highlight tepi**.

---

## 1. Advanced typography engineering (rekayasa tipografi headline)

**Fungsi.** Menjadikan kata-kata promo sebagai visual utama: ukuran, berat, jarak, kemiringan
dan susunan baris diatur supaya headline terbaca dari jauh dan terasa "ramai/hemat".

**Kapan dipakai.** Saat mekanisme atau manfaat promo adalah alasan orang berhenti (BELI 2
GRATIS 1, HEMAT, SERBU, harga coret). Tidak cocok untuk brand premium yang tenang; turunkan
ke 1 lapisan outline tanpa extrusion.

**Software.** HTML/CSS/SVG (dipakai PICEL), Illustrator (Type on path, Envelope Distort),
Photoshop (Warp Text), Figma, Canva.

**Proses.**
1. Tulis headline maksimal 2 baris, 2–4 kata per baris. Pecah di jeda makna
   ("BELI 2 / GRATIS 1", bukan "BELI 2 GRATIS / 1").
2. Pilih display font tebal dan lebar (Erica One, Boldonse, Big Shoulders Bold untuk versi
   ramping) atau font brand bila punya bobot Black/Heavy.
3. Leading rapat 0,86–0,95; tracking 0 sampai sedikit negatif untuk display.
4. Kata kunci (angka, GRATIS, %, harga) 1,2–1,6x lebih besar dari kata pengantar.
5. Beri energi lewat arah, dan VARIASIKAN arahnya antar desain dalam satu kampanye/feed
   (masukan SC 14 Des: "semuanya miring kiri" terasa monoton). Pilihan: naik ke kanan
   (−4° … −12°), turun ke kanan (+3° … +6°), lurus melengkung (arc lewat SVG textPath),
   atau lurus bertumpuk. Dalam satu desain, elemen pendukung (pita, badge, kupon) boleh
   berlawanan arah dengan headline supaya seimbang, tapi maksimal 2 sudut. Jangan
   memiringkan baris headline sendiri-sendiri dengan sudut berbeda.
6. Untuk headline diagonal di atas pita: putar pita dan teks dalam SATU wadah
   (lihat LEARNING_LOG, kegagalan member v1).

**Pertimbangan teknis.** Ukur lebar teks setelah font termuat (render.mjs menunggu font).
Pakai `white-space:nowrap` untuk baris yang tidak boleh patah. Angka harga pakai format
Indonesia: `Rp35.900`, titik ribuan, tanpa spasi setelah Rp.

**Kesalahan umum.** Semua desain satu seri miring ke arah yang sama; terlalu banyak kata; 3+ font; kemiringan berbeda tiap elemen; teks
melewati tepi pita/kanvas; kata penting dipotong baris; huruf kapital semua untuk kalimat
panjang (sulit dibaca).

**QC.** Headline terbaca di thumbnail 20% (216 px lebar untuk 1080). Tidak ada teks
terpotong (render.mjs tidak memberi peringatan overflow). Maks 2 font per desain.

---

## 2. 3D text and dimensional effects (huruf 3D / extrusion)

**Fungsi.** Memberi headline "badan" sehingga terlihat timbul dan berat, menonjol dari
latar yang ramai.

**Kapan dipakai.** Promo besar, harga/angka utama, kata mekanisme. Maksimal 1–2 elemen
3D per desain; selebihnya datar supaya ada kontras.

**Software.** SVG (salinan bertumpuk), CSS text-shadow berlapis, Illustrator (Effect →
3D and Materials → Extrude), Photoshop (layer style bertumpuk atau 3D), Blender untuk
hasil fotorealistis.

**Proses (SVG, teruji di contoh 01).**
1. Buat `<text>` utama.
2. Duplikat 6–10 kali, geser 1–1,5 px per salinan ke arah bayangan (mis. kanan-bawah),
   isi warna gelap brand (mis. hijau tua / navy), stroke sama tebal dengan outline.
3. Taruh salinan paling belakang dengan `feDropShadow` lembut sebagai bayangan jatuh.
4. Lapisan depan: outline + isi gradasi (teknik 3).

**Proses (CSS, teruji di contoh 02).** Dua elemen identik bertumpuk:
lapisan belakang = warna gelap + `-webkit-text-stroke` tebal + `text-shadow` bertingkat
(2px, 4px … 14px) + satu bayangan blur; lapisan depan = isi gradasi saja.
JANGAN menaruh `text-shadow` pada elemen yang memakai `background-clip:text`: bayangan
akan menutup isi dan headline jadi gelap (kegagalan cart v1).

**Pemisah extrusion dari latar (teruji uji kemampuan 14 Des).** Bila latar SEWARNA dengan
extrusion (mis. headline krem dengan extrusion marun di atas latar marun), kedalaman 3D
hilang. Tambahkan outline luar terang ("stiker") 30–44 px di belakang seluruh blok
(salinan teks paling belakang + salinan di posisi ujung extrusion, keduanya stroke warna terang).

**Pertimbangan teknis.** Angka besar (harga) gampang melebihi kanvas: ukur lebar setelah
render, sisakan ≥ 56 px kiri-kanan termasuk outline & extrusion. Arah extrusion harus sama dengan arah bayangan produk di desain
yang sama. Kedalaman 6–14 px untuk teks 150–200 px; lebih dalam terlihat murahan.
Extrusion warna lebih gelap 35–50% dari isi, bukan hitam murni.

**Kesalahan umum.** Arah 3D bertentangan dengan cahaya; extrusion hitam murni; kedalaman
berlebih sampai huruf menyatu; 3D pada teks kecil (tidak terbaca).

**QC.** Di versi abu-abu (qc_sheet.py) huruf tetap terpisah satu sama lain; arah
bayangan semua elemen konsisten.

---

## 3. Gradient and outline treatments (gradasi & outline)

**Fungsi.** Outline tebal memisahkan huruf dari latar apa pun; gradasi vertikal memberi
kesan cahaya dari atas dan "kilap".

**Kapan dipakai.** Hampir selalu pada headline ritel di atas latar foto/pola. Gradasi
boleh dilewati bila brand melarang.

**Software.** SVG `linearGradient` + `paint-order="stroke"`, CSS `background-clip:text` +
`-webkit-text-stroke`, Illustrator (Appearance panel: beberapa stroke), Photoshop
(Gradient Overlay + Stroke).

**Proses.**
1. Outline luar gelap 8–14% dari tinggi huruf (mis. stroke 22–26 px untuk teks 170 px).
   Di SVG pakai `paint-order="stroke"` supaya stroke tidak memakan isi.
2. Isi gradasi 3 titik terang→brand→gelap (mis. #FFF6B0 → #FFD23F → #FF9F1C).
   Titik terang di atas = cahaya dari atas.
3. Opsional highlight: stroke tipis putih 2–3 px digeser −2 px ke arah cahaya.
4. Opsional outline kedua (putih/kuning) di luar outline gelap untuk latar sangat gelap.

**Pertimbangan teknis.** Gradasi harus tetap memenuhi kontras ≥ 4,5:1 terhadap outline
di titik tergelap (cek dengan `../color-palette/scripts/contrast.py`). Di CSS, stroke
dibuat pada lapisan belakang supaya tidak memotong isi gradasi.

**Kesalahan umum.** Gradasi pelangi; outline tipis sehingga huruf tenggelam di latar
ramai; outline warna sama dengan latar; gradasi horizontal yang membuat satu sisi kata
pudar.

**QC.** Kontras isi-terhadap-outline ≥ 4,5:1; outline terlihat utuh di thumbnail 20%;
warna hanya dari palet brand (+ putih/hitam).
