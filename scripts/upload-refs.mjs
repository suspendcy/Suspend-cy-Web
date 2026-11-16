// Unggah gambar galeri referensi awal (supabase/seed-refs/*.jpg) ke bucket privat "assets" → agency/refs/<nama>.jpg
// Pakai: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/upload-refs.mjs   (jalankan di komputer sendiri, jangan bagikan kuncinya)
import { createClient } from "@supabase/supabase-js";
import { readdir, readFile } from "node:fs/promises";
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY dulu."); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });
const dir = new URL("../supabase/seed-refs/", import.meta.url);
for (const f of (await readdir(dir)).filter((x) => x.endsWith(".jpg"))) {
  const { error } = await sb.storage.from("assets").upload(`agency/refs/${f}`, await readFile(new URL(f, dir)), { contentType: "image/jpeg", upsert: true });
  console.log(error ? `✗ ${f}: ${error.message}` : `✓ ${f}`);
}
