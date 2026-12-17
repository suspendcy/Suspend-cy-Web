# Claude Chat

Tidak ada API resmi yang mengirim percakapan Claude Chat ke aplikasi lain, jadi **tidak ada sinkron otomatis**.

Cara memasukkan percakapan:
1. **Impor di Studio**: buka proyek → Percakapan → Impor percakapan → tempel teks atau unggah file ekspor (claude.ai → Settings → Export data). Pilih proyek. Studio menyimpan teks asli + ringkasan.
2. **Paket sinkron**: di akhir chat, minta Claude membuat paket sesuai `shared/templates/sync-packet.json`, lalu tempel di Studio.

Status awal selalu `pending`; menjadi `synced` hanya setelah tersimpan. Keputusan dari chat masuk `needs_review` sampai Owner mengonfirmasi.
