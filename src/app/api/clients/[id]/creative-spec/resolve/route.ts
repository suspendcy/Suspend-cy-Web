import { supabaseServer } from "@/lib/supabase/server";
import { route } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { resolveAndSave } from "@/lib/agents/resolve";
/** POST — jalankan Style Resolver sekarang (owner, tim yang ditugaskan). Suntingan manual dipertahankan. */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  return await resolveAndSave(supabaseServer(), params.id, { notes: "Disusun ulang manual" });
});
