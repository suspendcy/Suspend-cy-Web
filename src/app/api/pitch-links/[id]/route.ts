import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** DELETE — cabut tautan pitching (langsung tidak bisa dibuka). */
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  must(await supabaseServer().from("pitch_links").update({ revoked: true }).eq("id", params.id));
  return { revoked: true };
});
