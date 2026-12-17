# Claude Code

- **Sesi Claude di claude.ai dengan akses ke artefak Studio** (mis. thread project SUSPEND-CY WEB): membaca dan menulis database Studio langsung lewat tool database artefak, mengikuti `core/sync-engine/`.
- **Claude Code di komputer lokal tanpa akses artefak**: menulis paket ke `projects/<ID>/sync/<eventId>.json` lalu commit lewat PR. Pemeriksaan terjadwal yang sudah ada (12.00 & 21.00 WIB) memasukkannya ke Studio.
