# Tahap 8 — Agent Editor/Videographer

**Input:** footage mentah per slot + naskah slot (copy.script) + Creative Spec. **Output:** video final 1080×1920 MP4 berversi yang bisa direvisi.

## Arsitektur
Vercel tidak cocok untuk ffmpeg/Whisper, jadi render dikerjakan **worker** (`scripts/video-worker.ts`) di komputer studio atau VPS murah. Web app hanya mengantre (`video_edits.status = queued`); worker mengambil dengan `claim_video_edit` (SKIP LOCKED, service role), lalu menulis hasil ke storage `<client>/video/<slot>/vN.mp4`.

```
footage diunggah ─(3 mnt)→ auto_video_edit → video_edits(queued) → worker → review → setujui
                                                                   ↑                │
                                              revisi: EDL disunting ── render ulang ┘
```

## Langkah worker
1. **Probe** (ffprobe): durasi, resolusi (rotasi diperhitungkan), fps, audio.
2. **Transkripsi Whisper** per kata: `whisper.cpp` lokal (gratis, `WHISPER_CPP_BIN` + `WHISPER_MODEL`), atau OpenAI Whisper API (berbayar, `TRANSCRIBE_PROVIDER=openai`), atau tidak ada → caption diperkirakan dari voice-over naskah dan ditandai.
3. **Deteksi** adegan (`select=gt(scene,0.3)`) dan jeda (`silencedetect -32 dB ≥ 0,35 dtk`).
4. **Rencana (EDL)** — `planEdit`:
   - satuan ucapan = frasa transkrip (putus di jeda > 0,35 dtk/tanda baca) atau rentang bersuara;
   - take berulang (kemiripan ≥ 70%) → take terakhir dipakai;
   - hook = satuan paling mirip hook copy/adegan pembuka naskah, dipindah ke depan, dipangkas ≤ 5 dtk;
   - durasi maks House Style (umum 1:10, edukasi/dokumenter/akademik 1:30, ads 30 dtk, story 60 dtk) — buang satuan paling tidak relevan dengan naskah;
   - potongan > ~4,8 dtk dipecah di batas kata; bergantian punch-in 112%; tiap potongan ke-3 ditutup B-roll dengan suara A-roll tetap jalan (L-cut);
   - tanpa ucapan → montase mengikuti tempo signature (shot 1,5–3 dtk untuk energi sedang), satu teks layar per adegan naskah.
5. **Caption** ASS (2–4 kata, ≤ 18 huruf/baris, kata kunci warna aksen brand, ~66% tinggi layar, bayangan tipis, masuk 0,2 dtk ease-out) + teks hook 0–5 dtk. SRT ikut disimpan.
6. **Render** ffmpeg: reframe 9:16 (cover + crop, posisi horizontal per potongan), grading per potongan (preset House Style + `brand_profiles.video_grade`, saturasi maks +15), closing logo (latar warna brand, logo 96→100% + fade, handle), musik berlisensi dari `music_tracks` (ducking sidechain di bawah suara, fade out), loudnorm −14 LUFS, H.264 veryfast CRF 20, AAC 160k, faststart.

## Revisi
Di laci slot Kalender → Video: ubah masuk/keluar, urutan, hapus potongan, zoom, posisi reframe, teks caption (mode manual), teks hook, musik & volume, preset & slider grading, durasi closing → "Render ulang sebagai versi baru" (`request_video_edit` dengan EDL; worker memakai ulang analisis versi sebelumnya, tidak transkripsi ulang). Grading bisa disimpan sebagai grading klien untuk semua video berikutnya.

## Menjalankan worker
```
# di mesin worker (ffmpeg + opsional whisper.cpp)
export NEXT_PUBLIC_SUPABASE_URL=...   SUPABASE_SERVICE_ROLE_KEY=...   # simpan di env mesin itu, jangan dibagikan
export WHISPER_CPP_BIN=~/whisper.cpp/build/bin/whisper-cli WHISPER_MODEL=~/whisper.cpp/models/ggml-small.bin
npm run video:worker            # terus berjalan
npm run video:worker -- --once  # sekali (cron)
```

## Uji
`supabase/tests/video_test.sql` (V1–V17). Uji pipeline lokal: footage sintetis A-roll 1920×1080 bersuara + B-roll vertikal 3 adegan → transkrip tiruan (pengganti Whisper) & tanpa transkrip & montase → MP4 1080×1920, cek frame (hook, caption berwarna kata kunci, closing logo).
