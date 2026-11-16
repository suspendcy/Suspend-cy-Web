import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** POST {decision:"approved"|"changes", note} — review video internal. Revisi dikerjakan dengan menyunting EDL lalu render ulang. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ decision: string; note?: string }>(req);
  must(await supabaseServer().rpc("decide_video", { p_edit: params.id, p_decision: b.decision, p_note: b.note ?? null }));
  return { saved: true };
});
