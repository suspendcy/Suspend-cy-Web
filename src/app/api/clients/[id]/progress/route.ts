import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** GET /api/clients/:id/progress — status progres untuk portal klien. */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const sb = supabaseServer();
  const p = must(await sb.from("client_progress").select("*").eq("client_id", params.id).maybeSingle());
  if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
  const [gates, invoices] = await Promise.all([
    sb.from("review_gates").select("id,target_type,gate,status,round,round_limit,created_at").eq("client_id", params.id).neq("gate", "internal_qc").order("created_at", { ascending: false }),
    sb.from("invoices").select("id,number,title,total,status,due_on").eq("client_id", params.id).in("status", ["issued", "paid"]).order("created_at")
  ]);
  return { progress: p, gates: gates.data ?? [], invoices: invoices.data ?? [] };
});
