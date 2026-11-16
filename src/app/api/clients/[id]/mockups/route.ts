import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** GET mockup 3D klien · POST {obj, color?, note?} minta mockup baru (klien dari portal, owner, tim yang ditugaskan) → tugas desainer 3D. */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  return { items: must(await supabaseServer().from("mockup_items").select("*").eq("client_id", params.id).order("created_at")) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  const b = await body<{ obj: string; color?: string; note?: string }>(req);
  const id = must(await supabaseServer().rpc("request_mockup", { p_client: params.id, p_obj: b.obj, p_color: b.color ?? "primary", p_note: b.note?.slice(0, 600) ?? null }));
  await kickJobs();
  return { id };
});
