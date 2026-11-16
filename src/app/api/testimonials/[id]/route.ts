import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** PATCH — klien {consent} menarik/memberi izin tampil · owner {action: hide|show, reason?} (isi tidak pernah disunting). */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "klien"]);
  const b = await body<{ consent?: string; action?: string; reason?: string }>(req);
  const sb = supabaseServer();
  if (me.role === "klien") return { status: must(await sb.rpc("set_testimonial_consent", { p_id: params.id, p_consent: b.consent })) };
  return { status: must(await sb.rpc("moderate_testimonial", { p_id: params.id, p_action: b.action, p_reason: b.reason?.slice(0, 300) ?? null })) };
});
