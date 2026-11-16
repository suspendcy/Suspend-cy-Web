# Tahap 10 — Finance

## Alur
```
Gerbang 2 klien disetujui ─► auto_invoice (issued, jatuh tempo +7) ─► pengingat H-3 · H0 · H+3 · H+7 (email + WA)
                                                   │
             klien bayar: VA/QRIS (Xendit/Midtrans) │ transfer manual + unggah bukti
                     webhook terverifikasi          │ AI membaca nominal bukti → owner konfirmasi nominal riil
                                                   ▼
                     payments.paid (paid_amount) ─► Agent Finance: reconcile_payment → anomali
                                                   ▼
                     Σ pembayaran ≥ total ─► invoice.paid ─► kuitansi + file final ke email pendaftaran, portal terbuka
```

## Gateway
| | Xendit | Midtrans |
|---|---|---|
| Env | `XENDIT_SECRET_KEY`, `XENDIT_CALLBACK_TOKEN`, `XENDIT_VA_BANKS` | `MIDTRANS_SERVER_KEY`, `MIDTRANS_PRODUCTION` |
| Checkout | `POST /v2/invoices` (external_id = id pembayaran) | Snap `POST /snap/v1/transactions` (order_id = id pembayaran) |
| Metode | VA bank (+ `QRIS` bila `PAYMENT_QRIS=on`) | bca/bni/bri/permata/echannel/other_va (+ `other_qris`) |
| Webhook | header `x-callback-token` | `signature_key = SHA512(order_id+status_code+gross_amount+server_key)` |
| URL webhook | `https://domain/api/payments/webhook/xendit` | `https://domain/api/payments/webhook/midtrans` |

Webhook menyimpan nominal riil (`paid_amount`), tidak lagi menolak kurang bayar; referensi tak dikenal dicatat sebagai anomali dan dibalas 200 supaya gateway tidak mengulang. Sesi kedaluwarsa → anomali info.

## Agent Finance
- **Deterministik (database)**: `reconcile_payment` dijalankan trigger setiap pembayaran menjadi lunas → `finance_anomalies`: `underpaid`, `overpaid`, `duplicate`, `late`, `proof_mismatch` (+ `unknown_ref`, `expired` dari webhook). Notifikasi tim untuk selain "telat".
- **Bukti transfer**: `payment.claimed` → `read_payment_proof` membaca gambar dengan Claude vision (nominal, tanggal, bank, pengirim, referensi, keyakinan). Tanpa AI / PDF → ditandai cek manual. Nominal bukti ≠ tagihan → notifikasi owner.
- **Konfirmasi**: `confirm_payment(id, paid, amount, note)` — nominal bawaan dari bacaan AI, owner bisa mengubah; owner saja.

## Keuangan
`finance_summary(period)` (owner): pemasukan (pembayaran riil per tanggal bayar), biaya (`team_costs`), laba, porsi bagi hasil dari `app_settings.finance.shares`, per klien (ditagih, diterima, biaya terkait, piutang, telat), piutang total, anomali terbuka. Klien `internal_no_fee` dikecualikan; biaya yang ditandai untuk klien internal ditampilkan terpisah.

## Uji
`supabase/tests/finance_test.sql` F1–F10: invoice otomatis + idempoten, klien internal, kurang bayar → pelunasan → lunas, dobel, telat + nominal bukti beda, hak owner (tim ditolak), ringkasan & bagi hasil, klien tidak melihat data keuangan. Provider diuji dengan payload contoh (signature benar/salah, settlement/expire).
