import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET — log unggahan lengkap satu slot (owner & tim yang ditugaskan; RLS). */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  return { logs: must(await supabaseServer().from("publish_logs").select("id,version,attempt,step,ok,code,message,detail,at").eq("slot_id", params.id).order("at", { ascending: false }).limit(200)) };
});
