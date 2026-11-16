import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST /api/review-gates/:id/decision {decision:"approved"|"changes_requested", note} — klien (gate miliknya), owner, tim (QC internal). */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const b = await body<{ decision: string; note?: string }>(req);
  must(await supabaseServer().rpc("decide_gate", { p_gate: params.id, p_decision: b.decision, p_note: b.note ?? null }));
  await kickJobs();
  return { saved: true };
});
