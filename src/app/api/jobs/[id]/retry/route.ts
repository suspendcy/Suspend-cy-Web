import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST /api/jobs/:id/retry — jalankan ulang job gagal/dead (owner). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  must(await supabaseServer().rpc("retry_job", { p_id: params.id }));
  await kickJobs();
  return { queued: true };
});
