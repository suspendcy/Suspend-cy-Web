import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** PATCH /api/wa-outbox/:id {status:"sent"|"skipped"} — tandai pesan sudah dikirim / dilewati. */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim"]);
  const { status } = await body<{ status: string }>(req);
  if (!["sent", "skipped"].includes(status)) throw new HttpError(400, "Status tidak dikenal");
  const rows = must(await supabaseServer().from("wa_outbox").update({ status, sent_by: me.id, sent_at: new Date().toISOString() }).eq("id", params.id).select("id")) as unknown[];
  if (!rows.length) throw new HttpError(404, "Pesan tidak ditemukan");
  return { saved: true };
});
