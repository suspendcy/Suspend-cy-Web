import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { ASSET_KINDS_CLIENT, MAX_UPLOAD_MB } from "@/lib/validation";
/**
 * POST /api/clients/:id/assets
 *  {mode:"upload-url", kind, filename, size, mime} → signed upload URL (bucket privat "assets", path <client>/<kind>/<uuid>-nama)
 *  {mode:"register", kind, storage_path | url, label, mime, size} → catat aset (RLS memastikan klien hanya ke proyeknya)
 * GET  /api/clients/:id/assets → daftar aset + signed URL baca 10 menit
 */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim", "klien"]);
  const b = await body<{ mode: "upload-url" | "register"; kind: string; filename?: string; size?: number; mime?: string; storage_path?: string; url?: string; label?: string }>(req);
  if (me.role === "klien" && !(ASSET_KINDS_CLIENT as readonly string[]).includes(b.kind)) throw new HttpError(403, "Jenis file ini tidak bisa diunggah dari portal");
  const sb = supabaseServer();
  if (b.mode === "upload-url") {
    if ((b.size ?? 0) > MAX_UPLOAD_MB * 1024 * 1024) throw new HttpError(400, `Maksimal ${MAX_UPLOAD_MB} MB per file. Untuk video besar, pakai tautan Google Drive.`);
    const safe = String(b.filename ?? "file").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-80);
    const path = `${params.id}/${b.kind}/${crypto.randomUUID()}-${safe}`;
    const { data, error } = await sb.storage.from("assets").createSignedUploadUrl(path);
    if (error) throw new HttpError(403, "Tidak bisa menyiapkan unggahan untuk proyek ini");
    return { path, token: data.token, signedUrl: data.signedUrl };
  }
  if (!b.storage_path && !(b.url && /^https:\/\//.test(b.url))) throw new HttpError(400, "Isi file atau tautan https://");
  if (b.storage_path && !b.storage_path.startsWith(`${params.id}/${b.kind}/`)) throw new HttpError(400, "Lokasi file tidak sesuai");
  const row = must(await sb.from("assets").insert({ client_id: params.id, kind: b.kind, storage_path: b.storage_path ?? null, url: b.url ?? null, label: b.label?.slice(0, 120) ?? null, mime: b.mime ?? null, size_bytes: b.size ?? null }).select("id").single()) as { id: string };
  return { id: row.id };
});
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const sb = supabaseServer();
  const rows = must(await sb.from("assets").select("id,kind,label,url,storage_path,mime,size_bytes,created_at").eq("client_id", params.id).order("created_at", { ascending: false })) as { storage_path: string | null }[];
  const withUrls = await Promise.all(rows.map(async (a) => {
    if (!a.storage_path) return a;
    const { data } = await sb.storage.from("assets").createSignedUrl(a.storage_path, 600);
    return { ...a, signed_url: data?.signedUrl ?? null };
  }));
  return { assets: withUrls };
});
