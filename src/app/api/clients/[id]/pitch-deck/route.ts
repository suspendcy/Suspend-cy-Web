import { supabaseAdmin } from "@/lib/supabase/admin";
import { route } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { buildDeck } from "@/lib/pitch/deck";
/** GET — data feed mockup (sekarang vs rencana), mockup 3D, strategi, paket, dan kesiapan pitching (owner, tim yang ditugaskan). */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  return await buildDeck(supabaseAdmin(), params.id);
});
