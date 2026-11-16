import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** POST {reason} — batalkan invoice (bukan yang lunas). Pengingat yang terjadwal berhenti sendiri. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ reason: string }>(req);
  if ((b.reason ?? "").trim().length < 3) throw new HttpError(400, "Tulis alasan pembatalan");
  const r = must(await supabaseServer().from("invoices").update({ status: "void", void_reason: b.reason.slice(0, 300) }).eq("id", params.id).neq("status", "paid").select("id")) as unknown[];
  if (!r.length) throw new HttpError(400, "Invoice lunas tidak bisa dibatalkan");
  return { voided: true };
});
