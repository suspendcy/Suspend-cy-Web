import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** PATCH {status?, color?, design_asset_id?, note?} (owner, tim yang ditugaskan) · DELETE (owner). */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<Record<string, unknown>>(req), p: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (b.status != null) { if (!["requested", "in_progress", "review", "changes", "approved"].includes(String(b.status))) throw new HttpError(400, "Status tidak dikenal"); p.status = b.status; }
  if (b.color != null) p.color = String(b.color);
  if ("design_asset_id" in b) p.design_asset_id = b.design_asset_id || null;
  if (b.note != null) p.note = String(b.note).slice(0, 600);
  const sb = supabaseServer();
  if (p.status === "changes") { const cur = must(await sb.from("mockup_items").select("round").eq("id", params.id).single()) as { round: number }; p.round = cur.round + 1; }
  must(await sb.from("mockup_items").update(p).eq("id", params.id));
  return { saved: true };
});
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]); must(await supabaseServer().from("mockup_items").delete().eq("id", params.id)); return { deleted: true };
});
