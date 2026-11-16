import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { buildBrief, DEFAULT_RULES, type Ref, type Rules } from "@/lib/house-style";
import { briefFromSpec, type CreativeSpec } from "@/lib/agents/style-resolver";
/**
 * GET /api/house-style/brief?role=copy|design|video&client=<id>&format=text
 * Brief untuk agen copywriter, desainer, videographer/editor: house style aktif + referensi unggulan + brand kit klien.
 * Dipakai tim sekarang, dan menjadi konteks agen AI di Tahap 4 (belum ada panggilan AI di sini).
 */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url).searchParams, role = u.get("role") as "copy" | "design" | "video", cid = u.get("client");
  if (!["copy", "design", "video"].includes(role)) throw new HttpError(400, "role harus copy, design, atau video");
  const sb = supabaseServer();
  const style = must(await sb.from("house_style").select("id,version,rules").is("client_id", null).eq("is_active", true).maybeSingle()) as { id: string; version: number; rules: Rules } | null;
  const refs = must(await sb.from("house_refs").select("*").is("client_id", null).eq("featured", true).order("sort")) as Ref[];
  if (cid) { // agent hilir membaca Creative Spec klien, bukan brand kit mentah
    const row = must(await sb.from("creative_specs").select("version,spec").eq("client_id", cid).eq("kind", "client").eq("is_active", true).maybeSingle()) as { version: number; spec: CreativeSpec } | null;
    if (row) { const t = briefFromSpec(role, row.spec); return u.get("format") === "text" ? new Response(t, { headers: { "content-type": "text/markdown; charset=utf-8" } }) : { role, spec_version: row.version, brief: t }; }
  }
  let client: { name: string; business_type: string | null; kit: never; override?: Partial<Rules> } | undefined;
  if (cid) {
    const c = must(await sb.from("clients").select("name,business_type").eq("id", cid).maybeSingle()) as { name: string; business_type: string | null } | null;
    if (!c) throw new HttpError(404, "Klien tidak ditemukan");
    const kit = must(await sb.from("brand_profiles").select("palette,grading,typography,voice,wordmark").eq("client_id", cid).maybeSingle());
    // gaya khusus klien (bila ada) menimpa bagian yang diisi
    const cs = must(await sb.from("house_style").select("rules").eq("client_id", cid).eq("is_active", true).maybeSingle()) as { rules: Partial<Rules> } | null;
    client = { ...c, kit: kit as never, override: cs?.rules };
  }
  const rules = { ...(style?.rules ?? DEFAULT_RULES), ...(client?.override ?? {}) } as Rules;
  const text = buildBrief(role, rules, refs, client);
  if (u.get("format") === "text") return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8" } }) as unknown as Response;
  return { role, house_style_version: style?.version ?? null, brief: text };
});
