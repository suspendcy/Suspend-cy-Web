import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]); must(await supabaseServer().from("team_costs").delete().eq("id", params.id)); return { deleted: true };
});
