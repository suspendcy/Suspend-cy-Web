import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST — owner mengonfirmasi revisi di luar jatah paket (biaya sudah disepakati) → catatan diteruskan ke agen. */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  must(await supabaseServer().rpc("confirm_extra_revision", { p_gate: params.id }));
  await kickJobs();
  return { confirmed: true };
});
