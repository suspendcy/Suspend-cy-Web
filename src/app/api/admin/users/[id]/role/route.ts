import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** POST /api/admin/users/:id/role {role, active} — owner mengatur peran (owner/tim/klien). */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ role: string; active?: boolean }>(req);
  if (!["owner", "tim", "klien"].includes(b.role)) throw new HttpError(400, "Peran tidak dikenal");
  must(await supabaseServer().rpc("set_user_role", { target: params.id, new_role: b.role, is_active: b.active ?? true }));
  return { saved: true };
});
