import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { type Ref } from "@/lib/house-style";
import { cleanRef } from "@/lib/house-style/refs";
/** GET /api/house-refs (owner, tim) — galeri + URL gambar 10 menit · POST (owner) tambah referensi. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const c = new URL(req.url).searchParams.get("client"), sb = supabaseServer();
  let q = sb.from("house_refs").select("*").order("featured", { ascending: false }).order("sort");
  q = c ? q.eq("client_id", c) : q.is("client_id", null);
  const rows = must(await q) as Ref[];
  return { refs: await Promise.all(rows.map(async (r) => ({ ...r, thumb: r.storage_path ? (await sb.storage.from("assets").createSignedUrl(r.storage_path, 600)).data?.signedUrl ?? null : r.url }))) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = cleanRef(await body<Record<string, unknown>>(req));
  if (!b.title || !b.kind || !b.why) throw new HttpError(400, "Judul, jenis, dan alasan wajib diisi");
  return must(await supabaseServer().from("house_refs").insert(b).select("id").single());
});
