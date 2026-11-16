import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST {action: reschedule|cancel|retry|manual, at?, permalink?} — jadwal ulang, batalkan, coba lagi, atau tandai sudah diunggah manual. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<{ action: string; at?: string; permalink?: string }>(req);
  const r = must(await supabaseServer().rpc("publish_action", { p_slot: params.id, p_action: b.action, p_at: b.at ?? null, p_permalink: b.permalink?.trim().slice(0, 300) ?? null }));
  await kickJobs();
  return r;
});
