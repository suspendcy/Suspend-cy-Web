import { supabaseAdmin } from "@/lib/supabase/admin";
import { route } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { runDesignBatch } from "@/lib/design/agent";
/** POST — Agent Desain untuk semua slot yang sudah punya copy tapi belum punya desain (maks 12 per panggilan). */
export const POST = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  return await runDesignBatch(supabaseAdmin(), params.id);
});
