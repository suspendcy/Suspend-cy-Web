import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST {decision: approved|changes_requested|rejected, note} — Gerbang 1 strategi. Revisi/tolak → Agent Strategi menyusun ulang dengan catatan. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ decision: string; note?: string }>(req);
  must(await supabaseServer().rpc("review_strategy", { p_strategy: params.id, p_decision: b.decision, p_note: b.note?.slice(0, 1000) ?? null }));
  await kickJobs();
  return { saved: true };
});
