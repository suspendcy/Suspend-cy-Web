import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** POST /api/invoices/:id/issue — terbitkan (nomor INV/SPC/YYYY/MM/NNNN dibuat database, berurutan). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const rows = must(await supabaseServer().from("invoices").update({ status: "issued" }).eq("id", params.id).in("status", ["draft", "scheduled"]).select("number,due_on")) as { number: string }[];
  if (!rows.length) throw new HttpError(400, "Invoice ini sudah terbit atau dibatalkan");
  return rows[0];
});
