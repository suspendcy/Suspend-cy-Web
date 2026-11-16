import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/jobs?status= — monitor orchestrator (owner). */
export const GET = route(async (req: Request) => {
  await apiRole(["owner"]);
  const s = new URL(req.url).searchParams.get("status");
  let q = supabaseServer().from("jobs").select("id,type,status,attempts,max_attempts,run_after,last_error,created_at,updated_at,client_id,event_id").order("created_at", { ascending: false }).limit(200);
  if (s) q = q.eq("status", s);
  return { jobs: must(await q) };
});
