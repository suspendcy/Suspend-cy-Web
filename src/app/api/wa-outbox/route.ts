import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { waLink } from "@/lib/wa";
/** GET /api/wa-outbox?status=ready — pesan WhatsApp siap kirim (owner semua, tim klien yang ditugaskan), lengkap dengan tautan wa.me. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const s = new URL(req.url).searchParams.get("status") ?? "ready";
  const rows = must(await supabaseServer().from("wa_outbox").select("id,client_id,to_number,body,purpose,status,created_at,clients(name)").eq("status", s).order("created_at").limit(100)) as { to_number: string; body: string }[];
  return { messages: rows.map((r) => ({ ...r, link: waLink(r.to_number, r.body) })) };
});
