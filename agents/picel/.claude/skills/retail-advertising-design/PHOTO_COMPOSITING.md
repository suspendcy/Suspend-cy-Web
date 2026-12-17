# Photo Compositing untuk Iklan Ritel

Empat teknik ini membuat produk/objek dari foto berbeda terlihat berada di satu tempat
yang sama. Urutan kerja: **isolasi → cocokkan cahaya & warna → tempatkan → bayangan → latar**.

---

## 4. Photo masking and object isolation (isolasi objek)

**Fungsi.** Memisahkan produk/orang/tangan dari latar fotonya menjadi PNG transparan.

**Kapan dipakai.** Setiap foto produk yang akan ditempel di latar promo, atau bila latar
foto asli berantakan.

**Software.** rembg + `scripts/isolate.py` (gratis, lokal, teruji), Photoshop (Select
Subject → Select and Mask, Pen Tool untuk tepi keras kemasan), Canva Background Remover,
GIMP (Foreground Select).

**Proses.**
1. Pakai foto sumber sebesar mungkin (idealnya sisi terpanjang ≥ 1500 px untuk produk yang
   tampil ≥ 400 px di 1080 px).
2. `python3 scripts/isolate.py foto.jpg --out cut/` (model isnet-general-use).
3. Defringe: alfa dikecilkan 1 px lalu dihaluskan 0,8 px (sudah di skrip) untuk membuang
   sisa warna latar di tepi.
4. Periksa hasil di atas latar gelap DAN terang (halo terang terlihat di latar gelap,
   halo gelap terlihat di latar terang).
5. Kemasan bertepi lurus (kotak, botol): di Photoshop lebih bersih dengan Pen Tool.

**Pertimbangan teknis.** Model otomatis lemah pada: objek transparan (gelas, plastik
bening), rambut halus, objek yang warnanya sama dengan latar, dan foto yang memuat
beberapa objek (model dapat memilih yang salah: di uji sushi, cakupan objek hanya 17,6%).
Skrip mencetak peringatan bila sumber < 800 px.

**Kesalahan umum.** Halo putih; tepi bergerigi; bagian produk ikut terhapus (tutup botol,
gagang); bayangan asli ikut terpotong separuh; memperbesar potongan kecil sampai buram.

**Pilih model sesuai objek (teruji 14 Des).** Orang: `--model u2net_human_seg` (rambut &
bahu lebih bersih, tapi tas/benda bawaan ikut hilang). Benda umum: `isnet-general-use`.
Objek berjaring/bertumpuk (keranjang plastik berisi barang, rak kawat) GAGAL di kedua model:
pakai potongan foto persegi bersudut bulat sebagai kartu produk, jangan dipaksa cutout.

**QC.** Zoom 200% di tepi: tanpa halo/garis latar lama. Cakupan objek masuk akal. Sumber
tidak diperbesar lebih dari 1,3x ukuran aslinya.

---

## 5. Realistic product compositing (compositing produk realistis)

**Fungsi.** Menyusun beberapa produk hasil isolasi menjadi satu kelompok yang meyakinkan
(di podium, dalam keranjang, di rak, di tangan).

**Kapan dipakai.** Katalog multi-produk, promo bundling, "beli 2 gratis 1", promo
kategori (produk beku, buah, kebutuhan rumah).

**Software.** HTML/CSS/SVG (urutan lapisan dengan posisi absolut), Photoshop (layer +
mask), Figma, Canva.

**Proses (pola keranjang, teruji di contoh 02).**
1. Gambar wadah dalam 2 lapis: dinding belakang (di belakang produk) dan muka depan/kisi
   (di depan produk).
2. Taruh produk di antara keduanya; 30–45% bagian bawah produk tertutup kisi depan
   supaya terlihat "di dalam".
3. Variasikan rotasi (−10° … +12°) dan tinggi; produk utama paling besar dan di tengah.
4. Nama/label produk harus tetap terbaca: objek pengisi (buah, dekorasi) ditaruh di sisi,
   jangan menutup label (kegagalan cart v2).
5. Kisi depan transparan ringan (opacity ≈ 0,2) supaya produk tidak pucat.

**Pertimbangan teknis.** Skala antar produk harus logis (kemasan 500 g tidak lebih kecil
dari apel). Sumber foto dengan sudut kamera berbeda tidak bisa disamakan hanya dengan
geser/putar: pilih foto dengan sudut serupa.

6. Satu gaya untuk semua isi wadah: semua foto ATAU semua ilustrasi 3D. Mencampur
   kemasan vektor datar dengan buah foto membuat hasil "tempel-tempelan" (masukan SC
   14 Des, contoh `02-v3-tempelan.jpg`).
7. Lem visual yang membuat objek menyatu: bagian dalam wadah lebih gelap (ambient
   occlusion), bayangan bibir wadah jatuh ke produk, kemasan punya sisi atas & samping
   yang mengikuti arah cahaya, wadah berdiri di lantai dengan roda/kaki dan bayangan
   lantai, satu lapisan cahaya global di atas semua.

**Kesalahan umum.** Campuran foto dan vektor datar; wadah melayang tanpa kaki/lantai; produk melayang di atas wadah; label produk tertutup; skala acak;
semua produk menghadap sudut yang sama persis (kaku); lapisan depan terlalu pekat.

**QC.** Setiap produk yang dijual punya nama terbaca. Tidak ada produk yang melayang
tanpa bayangan. Urutan lapisan masuk akal saat dilihat 2 detik.

**Teknik keluar bingkai / pop-out (teruji, uji kemampuan tes 4).** Foto ditaruh di jendela
(`overflow:hidden`) dan cutout orang/objek dari foto YANG SAMA ditaruh di atasnya dengan
transformasi identik, tanpa klip. Di dalam jendela keduanya berimpit; di luar jendela hanya
cutout yang tampak, jadi kepala/tangan "keluar" dari bingkai. Tepi atas jendela harus memotong
subjek (kepala di atas garis), beri drop-shadow lembut pada cutout.

**Menempel objek ke foto nyata (teruji, tes 2):** `scripts/composite.py` (lihat docstring).
Bandingkan selalu dengan `--raw`: tanpa bayangan kontak objek terlihat melayang.

---

## 6. Lighting and shadow integration (integrasi cahaya & bayangan)

**Fungsi.** Menyamakan arah cahaya, warna dan bayangan supaya objek tidak tampak
"tempelan".

**Kapan dipakai.** Setiap compositing. Ini pembeda utama hasil amatir vs profesional.

**Software.** CSS `filter: drop-shadow()` + elips blur, SVG filter, Pillow
(ImageEnhance untuk kontras/saturasi/kecerahan, mirror), Photoshop (Curves, Color
Balance, Match Color, layer bayangan dengan Multiply).

**Proses.**
1. Tentukan satu sumber cahaya untuk seluruh desain (mis. kiri-atas).
2. Cerminkan foto yang cahayanya dari arah berlawanan (jeruk di uji 01 dicerminkan).
3. Samakan kontras/saturasi/kecerahan antar potongan (uji: kontras 1,08, saturasi 1,12,
   kecerahan 1,05).
4. Bayangan kontak: elips gelap blur 8–12 px tepat di bawah titik sentuh, opacity 0,4–0,5.
5. Bayangan jatuh: `drop-shadow(0 6px 6px rgba(gelap-latar,.45))` ke arah berlawanan
   cahaya. Warna bayangan = versi gelap warna latar, bukan hitam netral.
6. Extrusion headline dan bayangan produk harus searah.

**Pertimbangan teknis.** Foto dengan sisi bayangan keras (separuh objek hampir hitam)
sebaiknya DITOLAK, bukan diperbaiki: uji 14 Des mencoba mengangkat bayangan jeruk dan
menyamakan rona, hasilnya kusam/kehijauan. Minta foto dengan cahaya merata. Bayangan yang ada di foto asli sering terpotong saat isolasi;
lebih baik buang lalu buat ulang. Foto dengan sisi gelap kuat (jeruk di uji 02) tetap
terlihat tidak cocok bila desain terang: pilih foto dengan cahaya merata.

**Kesalahan umum.** Bayangan ke arah berbeda; bayangan hitam pekat di latar berwarna;
objek tanpa bayangan kontak (melayang); satu produk jauh lebih jenuh dari yang lain.

**QC.** Semua bayangan searah. Tidak ada objek tanpa bayangan kontak. Di versi abu-abu,
objek tidak tampak "terpotong tempel".

---

## 7. Background manipulation (manipulasi latar)

**Fungsi.** Membuat latar yang mengarahkan mata ke produk/headline: sinar, radial,
bokeh, bidang diagonal, podium, tanpa menyaingi isi.

**Kapan dipakai.** Hampir semua iklan ritel. Latar foto toko hanya bila foto itu nyata
milik klien.

**Software.** CSS gradient (radial, `repeating-conic-gradient` untuk sinar), SVG,
Photoshop (Gaussian Blur, Lens Blur, Gradient Map), Canva.

**Proses.**
1. Warna dasar brand dengan radial lebih terang di titik fokus (belakang produk).
2. Sinar/starburst dari titik fokus, opacity 0,07–0,35, ditutup mask radial supaya
   tidak sampai tepi.
3. Bidang diagonal (−8° … −12°) untuk membagi zona headline dan zona produk.
4. Podium/panggung (elips gradasi) bila produk butuh "lantai".
5. Bokeh: lingkaran radial buram, sedikit dan tidak di belakang teks kecil.

**Pertimbangan teknis.** Pola sinar membuat teks kecil sulit dibaca: teks kecil harus
di atas bidang polos atau berlatar pita. Tepi bidang diagonal tidak boleh memotong
teks (kegagalan subjudul uji 02: "pilihan" jatuh di atas tepi kuning).

**Kesalahan umum.** Latar lebih ramai dari produk; teks di atas tepi dua warna; warna
latar di luar palet brand; sinar menyebar sampai tepi kanvas.

**QC.** Mata jatuh pertama ke headline/produk (uji blur: perkecil desain dan lihat titik
paling kontras). Tidak ada teks kecil di atas pola sinar atau tepi bidang.
