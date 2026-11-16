import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST /api/payments/:id/claim {proof_asset_id?} — klien: "Saya sudah bayar" + bukti. Owner dikabari untuk cek & tandai lunas. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["klien", "owner"]);
  const b = await body<{ proof_asset_id?: string | null }>(req);
  must(await supabaseServer().rpc("claim_payment", { p_payment: params.id, p_proof: b.proof_asset_id ?? null }));
  await kickJobs();
  return { claimed: true };
});
