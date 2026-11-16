import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
import { kickJobs } from "@/lib/orchestrator/kick";
/**
 * POST — Gerbang 3 (cek akhir sebelum tayang), owner/tim yang ditugaskan.
 * {decision:"approved", caption, publish_at, media:[{asset_id, type, role?}], note?} → terjadwal (auto/manual)
 * {decision:"revise", target: copy|design|video|umum, note} → kembali ke agen terkait dengan catatan
 */
type M = { asset_id: string; type: "image" | "video"; role?: "cover" };
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<{ decision: string; note?: string; target?: string; caption?: string; publish_at?: string; media?: M[] }>(req);
  const media = Array.isArray(b.media) ? b.media.slice(0, 11).map((m) => ({ asset_id: String(m.asset_id), type: m.type === "video" ? "video" : "image", ...(m.role === "cover" ? { role: "cover" } : {}) })) : null;
  if (b.publish_at && Number.isNaN(Date.parse(b.publish_at))) throw new HttpError(400, "Jam tayang tidak valid");
  const r = must(await supabaseServer().rpc("final_check", {
    p_slot: params.id, p_decision: b.decision, p_note: b.note?.slice(0, 1000) ?? null, p_target: b.target ?? "umum",
    p_caption: typeof b.caption === "string" ? b.caption.slice(0, 2300) : null, p_media: media, p_at: b.publish_at ?? null,
  })) as { status: string };
  if (r.status !== "blocked") await kickJobs();
  return r;
});
