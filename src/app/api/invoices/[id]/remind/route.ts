import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST — kirim pengingat sekarang (email + WhatsApp siap kirim). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const inv = must(await supabaseAdmin().from("invoices").select("client_id").eq("id", params.id).single()) as { client_id: string };
  must(await supabaseAdmin().from("jobs").insert({ type: "invoice_reminder", client_id: inv.client_id, payload: { invoice_id: params.id, kind: "manual" } }));
  await kickJobs();
  return { queued: true };
});
