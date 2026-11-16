import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { cleanBrandKit, type BrandKitInput } from "@/lib/validation";
/** GET/PUT /api/clients/:id/brand-kit — klien (miliknya sendiri), owner, tim (baca). Akses dijaga RLS. */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const sb = supabaseServer();
  const kit = must(await sb.from("brand_profiles").select("*").eq("client_id", params.id).maybeSingle());
  if (!kit) throw new HttpError(404, "Brand Kit tidak ditemukan atau bukan milik Anda");
  const assets = must(await sb.from("assets").select("id,kind,label,url,storage_path,mime,created_at").eq("client_id", params.id).in("kind", ["logo", "icon", "reference"]).order("created_at"));
  return { kit, assets };
});
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "klien"]);
  const patch = cleanBrandKit(await body<BrandKitInput>(req));
  const sb = supabaseServer();
  const rows = must(await sb.from("brand_profiles").update(patch).eq("client_id", params.id).select("completeness")) as { completeness: number }[];
  if (!rows.length) throw new HttpError(403, "Anda tidak bisa mengubah Brand Kit ini");
  return { saved: true, completeness: rows[0].completeness };
});
