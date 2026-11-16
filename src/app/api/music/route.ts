import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/**
 * Pustaka musik berlisensi (owner). Unggah: {mode:"upload-url", filename, mime, size} → URL bertanda tangan ke agency/music/…
 * lalu {mode:"register", storage_path, title, artist?, mood[], energy, bpm?, license}. Tanpa keterangan lisensi = ditolak.
 */
export const GET = route(async () => {
  await apiRole(["owner", "tim"]);
  return { tracks: must(await supabaseServer().from("music_tracks").select("id,title,artist,mood,energy,bpm,duration_s,license,active,created_at").order("created_at", { ascending: false })) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ mode: string; filename?: string; mime?: string; size?: number; storage_path?: string; title?: string; artist?: string; mood?: string[]; energy?: string; bpm?: number; license?: string }>(req), sb = supabaseServer();
  if (b.mode === "upload-url") {
    if (!/^audio\//.test(b.mime ?? "")) throw new HttpError(400, "Pilih file audio (mp3/m4a/wav)");
    if ((b.size ?? 0) > 30 * 1024 * 1024) throw new HttpError(400, "Maksimal 30 MB per lagu");
    const path = `agency/music/${crypto.randomUUID()}-${String(b.filename ?? "lagu").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-60)}`;
    const { data, error } = await sb.storage.from("assets").createSignedUploadUrl(path);
    if (error) throw new HttpError(403, "Tidak bisa menyiapkan unggahan");
    return { path, token: data.token };
  }
  if (!b.storage_path?.startsWith("agency/music/")) throw new HttpError(400, "Lokasi file tidak sesuai");
  if (!b.title?.trim() || (b.license ?? "").trim().length < 8) throw new HttpError(400, "Isi judul dan keterangan lisensi (sumber + izin pakai komersial)");
  const a = must(await sb.from("assets").insert({ client_id: null, kind: "music", storage_path: b.storage_path, label: b.title, mime: b.mime ?? null, size_bytes: b.size ?? null }).select("id").single()) as { id: string };
  const t = must(await sb.from("music_tracks").insert({ title: b.title.trim().slice(0, 120), artist: b.artist?.slice(0, 120) ?? null, mood: (b.mood ?? []).map((m) => m.trim().toLowerCase()).filter(Boolean).slice(0, 8), energy: ["tenang", "sedang", "tinggi"].includes(b.energy ?? "") ? b.energy : "sedang", bpm: b.bpm || null, asset_id: a.id, license: b.license!.trim().slice(0, 300) }).select("id").single()) as { id: string };
  return { id: t.id };
});
