import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { HttpError } from "@/lib/auth";
/** Pastikan pengguna (owner / tim yang ditugaskan) boleh mengerjakan klien ini sebelum agen dijalankan dengan service role. */
export async function assertCanWork(clientId: string) {
  const { data, error } = await supabaseServer().rpc("can_work_on", { p_client: clientId });
  if (error || data !== true) throw new HttpError(403, "Anda tidak punya akses ke klien ini");
}
export async function slotClient(slotId: string) {
  const { data } = await supabaseServer().from("content_calendar").select("client_id").eq("id", slotId).maybeSingle();
  if (!data) throw new HttpError(404, "Slot tidak ditemukan");
  await assertCanWork((data as { client_id: string }).client_id); return (data as { client_id: string }).client_id;
}
