import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST — setujui strategi lewat Gerbang 1 (sama dengan /review decision=approved): slot masuk Kalender, Copywriter menulis draf. */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  must(await supabaseServer().rpc("review_strategy", { p_strategy: params.id, p_decision: "approved", p_note: null }));
  await kickJobs();
  return { approved: true };
});
