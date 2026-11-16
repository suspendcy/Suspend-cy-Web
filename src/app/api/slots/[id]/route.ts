import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
/** GET slot lengkap + riwayat copy · PATCH jadwal/format/pilar/tema (owner, tim yang ditugaskan). */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const sb = supabaseServer();
  const [slot, hist, gate] = await Promise.all([
    sb.from("content_calendar").select("*").eq("id", params.id).single(),
    sb.from("content_copies").select("version,engine,created_at").eq("slot_id", params.id).order("version", { ascending: false }),
    sb.from("review_gates").select("id,status,round,note,decided_at").eq("target_type", "slot").eq("target_id", params.id).eq("gate", "internal_qc").order("created_at", { ascending: false }).limit(5)
  ]);
  return { slot: must(slot), history: must(hist), reviews: must(gate) };
});
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<Record<string, unknown>>(req), patch: Record<string, unknown> = {};
  if (b.publish_at) { const d = new Date(String(b.publish_at)); if (isNaN(+d)) throw new HttpError(400, "Tanggal belum valid"); patch.publish_at = d.toISOString(); }
  if (b.format) { if (!["feed", "carousel", "reels", "story", "ads"].includes(String(b.format))) throw new HttpError(400, "Format tidak dikenal"); patch.format = b.format; }
  for (const k of ["pillar", "theme", "objective"]) if (k in b) patch[k] = String(b[k] ?? "").slice(0, 200) || null;
  patch.updated_at = new Date().toISOString();
  must(await supabaseAdmin().from("content_calendar").update(patch).eq("id", params.id));
  return { saved: true };
});
