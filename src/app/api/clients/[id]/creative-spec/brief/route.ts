import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { briefFromSpec, type CreativeSpec } from "@/lib/agents/style-resolver";
/** GET ?role=copy|design|video[&format=text] — brief agent hilir, dibangun HANYA dari Creative Spec aktif. */
export const GET = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url).searchParams, role = u.get("role") as "copy" | "design" | "video";
  if (!["copy", "design", "video"].includes(role)) throw new HttpError(400, "role harus copy, design, atau video");
  const row = must(await supabaseServer().from("creative_specs").select("version,spec").eq("client_id", params.id).eq("kind", "client").eq("is_active", true).maybeSingle()) as { version: number; spec: CreativeSpec } | null;
  if (!row) throw new HttpError(404, "Creative Spec belum ada. Jalankan Style Resolver dulu.");
  const text = briefFromSpec(role, row.spec);
  if (u.get("format") === "text") return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8" } });
  return { role, spec_version: row.version, brief: text };
});
