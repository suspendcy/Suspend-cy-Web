import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/**
 * GET ?client=&period= — papan review: gerbang strategi & feed (menunggu + riwayat ronde + catatan per item),
 * status kelengkapan feed per periode. RLS: owner semua, tim hanya klien yang ditugaskan.
 */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url), client = u.searchParams.get("client"), period = u.searchParams.get("period"), sb = supabaseServer();
  let gq = sb.from("review_gates").select("id,client_id,target_type,target_id,gate,status,round,round_limit,period,note,summary,extra,extra_confirmed,decided_role,decided_at,created_at,clients(name)").in("target_type", ["strategy", "feed"]).order("created_at", { ascending: false }).limit(80);
  if (client) gq = gq.eq("client_id", client); if (period) gq = gq.eq("period", period);
  const gates = must(await gq) as { id: string; target_id: string; target_type: string }[];
  const ids = gates.map((g) => g.id);
  const items = ids.length ? must(await sb.from("review_items").select("id,gate_id,slot_id,target,note,routed_at,resolved_at,created_at").in("gate_id", ids).order("created_at")) : [];
  let sq = sb.from("strategies").select("id,client_id,period,status,engine,revision_note,plan,updated_at,clients(name)").order("period", { ascending: false }).limit(20);
  if (client) sq = sq.eq("client_id", client); if (period) sq = sq.eq("period", period);
  const strategies = must(await sq) as { id: string; status: string }[];
  const feeds = await Promise.all(strategies.filter((s) => s.status === "approved").map(async (s) => ({ strategy_id: s.id, ...(must(await sb.rpc("feed_status", { p_strategy: s.id })) as object) })));
  return { gates, items, strategies, feeds };
});
