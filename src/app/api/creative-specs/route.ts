import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/creative-specs?client= · POST (owner) — brief kreatif per slot, mengunci versi house style yang dipakai. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const c = new URL(req.url).searchParams.get("client");
  let q = supabaseServer().from("creative_specs").select("*").order("created_at", { ascending: false });
  if (c) q = q.eq("client_id", c);
  return { specs: must(await q) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<Record<string, unknown>>(req);
  const sb = supabaseServer();
  const active = (await sb.from("house_style").select("id").eq("client_id", b.client_id as string).eq("is_active", true).maybeSingle()).data
    ?? (await sb.from("house_style").select("id").is("client_id", null).eq("is_active", true).maybeSingle()).data;
  return must(await sb.from("creative_specs").insert({ client_id: b.client_id, slot_id: b.slot_id ?? null, format: b.format, aspect: b.aspect ?? null, duration_s: b.duration_s ?? null, copy_brief: b.copy_brief ?? null, visual_brief: b.visual_brief ?? null, house_style_id: active?.id ?? null }).select("id").single());
});
