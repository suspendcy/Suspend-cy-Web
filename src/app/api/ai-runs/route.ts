import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/ai-runs — log panggilan AI + total biaya (owner). Tahap 1: tabel siap, belum ada panggilan AI. */
export const GET = route(async () => {
  await apiRole(["owner"]);
  const rows = must(await supabaseServer().from("ai_runs").select("id,client_id,purpose,model,input_tokens,output_tokens,cost_usd,latency_ms,status,created_at").order("created_at", { ascending: false }).limit(200)) as { cost_usd: number }[];
  return { runs: rows, total_cost_usd: rows.reduce((a, r) => a + Number(r.cost_usd), 0) };
});
