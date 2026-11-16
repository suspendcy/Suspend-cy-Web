import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { diffPaths } from "@/lib/agents/brand-profile";
import { buildSpec, resolveAndSave } from "@/lib/agents/resolve";
/**
 * GET  /api/clients/:id/creative-spec — versi aktif + riwayat (owner, tim yang ditugaskan)
 * PUT  {spec?, unlock?: string[], weight?: 50–90, notes?} — suntingan manual → versi baru.
 *      Field yang diedit disimpan sebagai overrides dan bertahan saat spec disusun ulang otomatis.
 */
export const GET = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const sb = supabaseServer(), v = new URL(req.url).searchParams.get("version");
  let q = sb.from("creative_specs").select("id,version,spec,overrides,weight_client,source,notes,is_active,created_at,created_by").eq("client_id", params.id).eq("kind", "client");
  q = v ? q.eq("version", Number(v)) : q.eq("is_active", true);
  const active = must(await q.maybeSingle());
  const versions = must(await sb.from("creative_specs").select("id,version,source,notes,weight_client,is_active,created_at").eq("client_id", params.id).eq("kind", "client").order("version", { ascending: false }).limit(30));
  return { spec: active, versions };
});
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim"]);
  const b = await body<{ spec?: unknown; unlock?: string[]; weight?: number; notes?: string }>(req);
  const sb = supabaseServer();
  const c = must(await sb.from("clients").select("id,style_weight").eq("id", params.id).maybeSingle()) as { id: string; style_weight: number } | null;
  if (!c) throw new HttpError(404, "Klien tidak ditemukan");                               // RLS: tim hanya klien yang ditugaskan
  let weight = c.style_weight;
  if (b.weight != null) {
    weight = Math.round(Number(b.weight)); if (!(weight >= 50 && weight <= 90)) throw new HttpError(400, "Bobot klien harus 50–90%");
    if (weight !== c.style_weight) must(await (me.role === "owner" ? sb : supabaseAdmin()).from("clients").update({ style_weight: weight }).eq("id", params.id));
  }
  const { spec: auto, overrides: cur } = await buildSpec(sb, params.id, { overrides: {}, weight });
  const curActive = (await sb.from("creative_specs").select("overrides").eq("client_id", params.id).eq("kind", "client").eq("is_active", true).maybeSingle()).data as { overrides: Record<string, unknown> } | null;
  const keep = Object.fromEntries(Object.entries(curActive?.overrides ?? cur ?? {}).filter(([k]) => !(b.unlock ?? []).includes(k)));
  const edits = b.spec ? Object.fromEntries(Object.entries(diffPaths(auto, b.spec)).filter(([k]) => !k.startsWith("meta.") && !k.startsWith("weight.") && k !== "schema" && !k.startsWith("client."))) : {};
  const overrides = { ...keep, ...edits }; for (const k of b.unlock ?? []) delete overrides[k];
  const r = await resolveAndSave(sb, params.id, { overrides, weight, source: Object.keys(edits).length || (b.unlock ?? []).length ? "manual" : "resolver", notes: b.notes || (Object.keys(edits).length ? `Diedit manual: ${Object.keys(edits).slice(0, 4).join(", ")}` : b.weight != null ? `Bobot ${weight}:${100 - weight}` : "Disusun ulang") });
  return { ...r, manual_fields: Object.keys(overrides) };
});
