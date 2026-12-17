# GitHub

Tanpa GitHub Actions. Repo dipetakan **eksplisit** di `projects/<ID>/project.json` → `repos`. Repo yang tidak dipetakan diabaikan.

Pemeriksaan terjadwal (12.00 & 21.00 WIB) membaca commit, PR, issue, rilis dari repo yang dipetakan, lalu menulis event `gh:<repo>:<jenis>:<nomor>` ke `pc_sync` + `pc_activity`.
Saat ini semua proyek ada di satu repo (`Suspend-cy-Web`); repo khusus klien dibuat hanya jika klien punya kode/website sendiri.
