import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
const TARGETS = ["copy", "design", "video", "umum"];
/**
 * POST {decision, note?, items?: [{slot_id, target, note}]} — putusan gerbang feed.
 * Gerbang 1 (owner/tim): approved | changes_requested | rejected. Gerbang 2 (klien di portal, atau owner): approved | changes_requested.
 */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const b = await body<{ decision: string; note?: string; items?: { slot_id?: string | null; target?: string; note?: string }[] }>(req);
  const items = (b.items ?? []).filter((x) => (x.note ?? "").trim().length >= 3).slice(0, 60).map((x) => ({ slot_id: x.slot_id ?? null, target: TARGETS.includes(x.target ?? "") ? x.target : "umum", note: String(x.note).trim().slice(0, 1000) }));
  if (b.decision === "changes_requested" && !items.length && (b.note ?? "").trim().length < 5) throw new HttpError(400, "Tulis catatan revisinya, per konten atau umum");
  const r = must(await supabaseServer().rpc("review_feed", { p_gate: params.id, p_decision: b.decision, p_note: b.note?.slice(0, 1000) ?? null, p_items: items }));
  await kickJobs();
  return r;
});
