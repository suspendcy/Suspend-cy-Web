# Quality Control: Iklan Ritel

Jalankan sebelum hasil dikirim ke Cya/Owner. Status akhir: **LULUS**, **PERBAIKI**
(ada gagal non-kritis), atau **BLOK** (ada gagal kritis ★). Sejalan dengan preflight
PASS/FIX/BLOCK PICEL.

## Alat

- `python3 scripts/qc_sheet.py desain.png` → lembar QC: penuh + abu-abu + thumbnail 20%.
- `node ../graphic-design/scripts/render.mjs ...` → peringatan overflow teks.
- `python3 ../color-palette/scripts/contrast.py <fg> <bg>` → rasio kontras.
- Zoom 200% di tepi potongan foto.

## Checklist

### Fakta & kepatuhan
- ★ Semua harga, tanggal, mekanisme, nama produk sama persis dengan brief (tidak dikarang).
- ★ Harga coret = harga normal dari brief; periode promo tampil.
- ★ S&K tampil, ≥ 18 px di 1080 px, kontras ≥ 4,5:1.
- ★ Tidak ada logo/merek/maskot pihak lain; tidak ada elemen salinan referensi.
- Placeholder `[ISI ...]` tidak tersisa (kalau ada, status PERBAIKI dan sebutkan).

### Brand
- ★ Dokumen brand sudah dibaca; warna hanya dari palet brand (+ putih/hitam).
- Maks 2 keluarga font; font brand dipakai bila ada.
- Logo klien di posisi dan ukuran sesuai panduan.

### Keterbacaan & hierarki
- ★ Headline dan harga promo terbaca di thumbnail 20%.
- Urutan 7 tingkat informasi (COMMERCIAL_LAYOUTS §10) terpenuhi.
- Uji 3 detik: mekanisme, satu harga, periode bisa disebut.
- Tidak ada teks kecil di atas pola sinar, bokeh, atau tepi bidang dua warna.

### Tipografi 3D
- Arah extrusion = arah bayangan produk.
- Isi gradasi vs outline ≥ 4,5:1; huruf tidak menyatu di versi abu-abu.
- Tidak ada `text-shadow` pada teks `background-clip:text`.

### Compositing
- Tepi potongan bersih (tanpa halo) di 200%.
- Semua objek punya bayangan kontak; semua bayangan searah.
- Warna/kontras antar potongan seragam; tidak ada sisi gelap yang melawan arah cahaya.
- Sumber foto tidak diperbesar > 1,3x (lembek); bila terpaksa, catat di laporan.
- Label produk yang dijual tidak tertutup objek lain.
- Semua isi satu gaya (foto semua / ilustrasi semua); wadah berdiri di lantai, ada AO di dalam wadah.
- Label harga menempel ke produknya (ekor penunjuk), tidak terdampar di pinggir.

### Teknis ekspor
- Ukuran pasti (1080×1350 / 1080×1080 / 1080×1920 / cetak 300 dpi).
- render.mjs tanpa peringatan overflow.
- Margin aman ≥ 56 px; zona UI story kosong. Angka harga besar + outline + extrusion tidak keluar kanvas.
- Teks tidak menimpa tulisan yang sudah ada di foto (spanduk/papan); logo tidak dobel.
- Tidak ada tabrakan elemen (cek render, bukan perkiraan).
- Atribut SVG inline yang diakhiri `/>` ditulis dengan tanda kutip (`fill="none"/>`); tanpa kutip, elemen berikutnya hilang diam-diam.
- Arah miring tipografi bervariasi dalam satu seri (tidak semua naik ke kanan).

## Format laporan QC (ditempel di hasil)

```
QC Iklan Ritel: <nama file>
Status: LULUS / PERBAIKI / BLOK
Gagal: <butir> → <perbaikan>
Catatan batasan: <mis. foto sumber 512 px, agak lembek>
```
