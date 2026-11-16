import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** GET /api/clients/:id · PATCH (owner): status, internal_no_fee, rev_limit, name, business_type, mockup_waived (lewati syarat mockup sebelum pitching/bayar) */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const sb = supabaseServer();
  const c = must(await sb.from("clients").select("*, client_services(service_id, qty, price)").eq("id", params.id).maybeSingle());
  if (!c) throw new HttpError(404, "Klien tidak ditemukan");
  return { client: c };
});
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<Record<string, unknown>>(req), allow = ["status", "internal_no_fee", "rev_limit", "name", "business_type", "instagram", "mockup_waived", "mockup_waived_note"];
  const patch = Object.fromEntries(Object.entries(b).filter(([k]) => allow.includes(k)));
  must(await supabaseServer().from("clients").update(patch).eq("id", params.id));
  return { saved: true };
});
