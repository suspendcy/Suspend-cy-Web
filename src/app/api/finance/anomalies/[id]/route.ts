import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** POST {status: resolved|ignored, note} — owner menutup anomali (mis. "sisa ditagih di invoice berikutnya", "refund 12/11"). */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ status: string; note: string }>(req);
  must(await supabaseServer().rpc("resolve_anomaly", { p_id: params.id, p_status: b.status, p_note: b.note }));
  return { saved: true };
});
