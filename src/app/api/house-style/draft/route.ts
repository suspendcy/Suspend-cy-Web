import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** Draf kerja editor (owner). Tersimpan otomatis, belum berlaku untuk tim sampai diterbitkan. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner"]);
  const scope = new URL(req.url).searchParams.get("client") ?? "agency";
  return { draft: must(await supabaseServer().from("house_style_drafts").select("rules,base_id,updated_at,updated_by").eq("scope", scope).maybeSingle()) };
});
export const PUT = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ rules: unknown; base_id?: string | null; client_id?: string | null }>(req);
  const scope = b.client_id ?? "agency";
  must(await supabaseServer().from("house_style_drafts").upsert({ scope, client_id: b.client_id ?? null, base_id: b.base_id ?? null, rules: b.rules ?? {}, updated_at: new Date().toISOString() }));
  return { saved: true, at: new Date().toISOString() };
});
export const DELETE = route(async (req: Request) => {
  await apiRole(["owner"]);
  const scope = new URL(req.url).searchParams.get("client") ?? "agency";
  must(await supabaseServer().from("house_style_drafts").delete().eq("scope", scope));
  return { deleted: true };
});
