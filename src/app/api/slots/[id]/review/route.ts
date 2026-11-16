import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST {decision:"approved"|"changes_requested", note, rewrite?} — putusan antrean review copy. rewrite=true → Copywriter menulis ulang dengan catatan. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ decision: string; note?: string; rewrite?: boolean }>(req), sb = supabaseServer();
  must(await sb.rpc("decide_copy", { p_slot: params.id, p_decision: b.decision, p_note: b.note ?? null }));
  if (b.decision === "changes_requested" && b.rewrite) { must(await sb.rpc("request_copy", { p_slot: params.id, p_note: b.note ?? null })); await kickJobs(); }
  return { saved: true };
});
