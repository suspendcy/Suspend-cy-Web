import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST /api/payments/:id/decision {paid, amount?, note} — owner mengonfirmasi transfer manual dengan nominal riil (bawaan: hasil baca bukti / tagihan). Agent Finance menandai selisih. Lunas → invoice.paid → kuitansi + file final. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ paid: boolean; amount?: number; note?: string }>(req);
  must(await supabaseServer().rpc("confirm_payment", { p_payment: params.id, p_paid: !!b.paid, p_amount: b.amount ? Math.round(Number(b.amount)) : null, p_note: b.note ?? null }));
  await kickJobs();
  return { saved: true };
});
