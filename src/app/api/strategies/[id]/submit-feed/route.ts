import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST — kirim feed satu periode ke Gerbang 1 (syarat: semua slot non-story copy disetujui + berdesain). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const id = must(await supabaseServer().rpc("submit_feed", { p_strategy: params.id }));
  await kickJobs();
  return { gate_id: id };
});
