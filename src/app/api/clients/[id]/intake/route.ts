import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
import { aiEnabled } from "@/lib/agents/llm";
import { igEnabled } from "@/lib/integrations/instagram";
/** GET hasil Intake + status IG · POST jalankan ulang agent Intake (owner, tim yang ditugaskan). */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const sb = supabaseServer();
  const [intake, ig, shots] = await Promise.all([
    sb.from("brand_intake").select("*").eq("client_id", params.id).maybeSingle(),
    sb.from("ig_status").select("*").eq("client_id", params.id).maybeSingle(),
    sb.from("assets").select("id,label,url,storage_path,created_at").eq("client_id", params.id).eq("kind", "social")
  ]);
  return { intake: must(intake), instagram: must(ig), screenshots: must(shots), engines: { ai: aiEnabled(), instagram_api: igEnabled() } };
});
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  must(await supabaseServer().rpc("request_intake", { p_client: params.id }));
  await kickJobs();
  return { queued: true };
});
