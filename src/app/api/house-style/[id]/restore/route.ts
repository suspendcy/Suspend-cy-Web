import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** POST /api/house-style/:id/restore — pulihkan versi lama sebagai versi baru (owner). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  return { version: must(await supabaseServer().rpc("house_style_restore", { p_id: params.id })) };
});
