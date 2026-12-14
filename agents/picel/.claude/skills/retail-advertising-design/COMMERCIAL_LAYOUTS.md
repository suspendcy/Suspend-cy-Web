# Komposisi Iklan Komersial & Hierarki Informasi Promo

---

## 8. Commercial advertising composition (komposisi iklan)

**Fungsi.** Mengatur posisi headline, produk, harga, dan CTA supaya mata bergerak dalam
satu jalur (Z atau diagonal) dan iklan "terbaca dalam 3 detik".

**Kapan dipakai.** Setiap iklan ritel. Pilih satu dari tiga pola teruji berikut.

| Pola | Untuk | Jalur mata | Contoh teruji |
|---|---|---|---|
| A. Headline + podium | 1–4 produk, harga coret | Headline atas → produk tengah → badge harga → bar CTA bawah | examples/01 (4:5) |
| B. Keranjang/grup | Bundling, beli X gratis Y, kategori | Mekanisme atas → keranjang → label harga di kiri-kanan → periode | examples/02 (4:5) |
| C. Pita diagonal + objek | Member, aplikasi, kupon, manfaat | Pita headline miring → daftar manfaat → objek (HP/kupon) → CTA | examples/03 (1:1) |

**Software.** HTML/CSS + render.mjs, Figma, Illustrator, InDesign (katalog), Canva.

**Proses.**
1. Bagi kanvas: zona hook (35–45% atas), zona produk/objek (35–45%), zona info & CTA
   (12–20% bawah). Untuk 9:16 sisakan 250 px atas dan 340 px bawah untuk UI aplikasi.
2. Satu titik fokus terbesar (headline ATAU produk), bukan dua yang sama besar.
3. Elemen miring (pita, badge, label) memakai 1–2 sudut saja (mis. −6° dan +5°).
4. Bar bawah berisi periode + CTA dengan warna kontras dari latar utama.
5. Margin aman ≥ 56–64 px di 1080 px.

**Pertimbangan teknis.** Ukuran: feed 1080×1350, persegi 1080×1080, story 1080×1920,
cetak A3/A4 300 dpi (render.mjs --scale atau --pdf). Teks yang berdempetan dengan objek
miring harus dicek di render, bukan di kepala (kegagalan kupon vs daftar manfaat member v2).

**Foto dengan papan/spanduk asli.** Jangan menaruh headline di atas tulisan yang sudah ada
di foto (spanduk, papan toko): dua pesan bertabrakan. Pindahkan teks ke panel polos dan
biarkan spanduk asli jadi bukti. Jangan pasang logo kedua bila logo sudah terlihat di foto.

**Kesalahan umum.** Semua elemen sama besar; elemen saling tabrak; CTA tenggelam; jalur
mata zig-zag acak; terlalu banyak sudut kemiringan.

**QC.** Uji 3 detik: orang yang melihat sekilas bisa menyebut mekanisme, satu harga, dan
periode. Tidak ada tabrakan elemen di render final.

---

## 10. Promotional information hierarchy (hierarki informasi promo)

**Fungsi.** Menyusun informasi promo dari yang paling memicu tindakan sampai yang wajib
tapi kecil, sehingga tidak ada yang hilang dan tidak ada yang berebut perhatian.

**Kapan dipakai.** Setiap iklan dengan harga, mekanisme, atau syarat.

**Urutan baku (besar → kecil).**
1. **Mekanisme/hook** (BELI 2 GRATIS 1, DISKON 30%, HEMAT): ukuran terbesar.
2. **Harga promo** (Rp35.900): angka tebal, warna aksen, 1,5–2x nama produk.
3. **Nama produk + ukuran** (Nuget Ayam 500 g).
4. **Harga normal dicoret** (Rp42.900): kecil, warna redup, garis coret jelas.
5. **Periode** (Sabtu – Minggu, 19 – 20 Des): di bar bawah atau pita, selalu ada.
6. **CTA + kanal** (Cek promo di toko →, Daftar di aplikasi →).
7. **S&K** (*Gratis 1 produk termurah …): ≥ 18 px di 1080 px, kontras ≥ 4,5:1.

**Software.** Sama dengan teknik 8; harga di katalog besar: InDesign + data merge.

**Proses.**
1. Tulis semua fakta dari brief ke daftar di atas; yang kosong jadi `[ISI ...]`.
2. Tetapkan skala: mis. hook 170 px, harga 52 px, nama 24 px, coret 22 px, periode 30 px,
   S&K 19 px (dipakai di contoh 02).
3. Label harga = kartu putih dengan outline + bayangan offset supaya terbaca di latar ramai.
   Taruh label MENEMPEL pada produknya (menumpang tepi wadah/produk, ekor penunjuk ke
   produk), bukan jauh di pinggir kanvas (masukan SC 14 Des: "harga terlalu ke samping").
   Label tidak boleh menutup nama produk.
4. Promo serba-harga (serba Rp5.000): harga cukup SATU kali sebagai hook; label harga di tiap
   kartu produk berulang dan mengganggu.
5. Satu harga utama per produk; jangan menampilkan 3 angka berbeda untuk produk yang sama.

**Pertimbangan teknis.** Aturan iklan (EPI/UU PK): harga coret harus harga normal yang
benar, periode dan S&K tidak boleh disembunyikan. Format: `Rp` + titik ribuan; tanggal
"19 – 20 Des 2026" (en dash bersela spasi).

**Kesalahan umum.** Harga normal lebih menonjol dari harga promo; periode lupa; S&K
terlalu kecil/kontras rendah; harga atau tanggal dikarang; satuan tidak disebut.

**QC.** Semua 7 tingkat ada (atau sengaja tidak relevan). Harga promo terbaca di
thumbnail 20%. S&K ≥ 18 px. Semua angka cocok dengan brief.
