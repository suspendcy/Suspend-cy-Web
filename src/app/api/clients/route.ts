import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/clients — owner: semua; tim: klien yang ditugaskan; klien: miliknya (RLS). */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim", "klien"]);
  const status = new URL(req.url).searchParams.get("status");
  let q = supabaseServer().from("clients").select("id,name,business_type,status,stage,intake_path,internal_no_fee,created_at").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  return { clients: must(await q) };
});
