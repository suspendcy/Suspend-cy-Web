import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST {decision:"approved"|"changes", note} — review desain internal. "changes" → Agent Desain membuat versi baru dengan catatan. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ decision: string; note?: string }>(req);
  must(await supabaseServer().rpc("decide_design", { p_design: params.id, p_decision: b.decision, p_note: b.note ?? null }));
  if (b.decision === "changes") await kickJobs();
  return { saved: true };
});
