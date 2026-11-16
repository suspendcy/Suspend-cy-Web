import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
import { runCopy, activeSpec } from "@/lib/agents/content";
import { cleanCopy } from "@/lib/agents/copywriter";
/**
 * POST {note?} — jalankan Agent Copywriter untuk slot ini sekarang (draf → antrean review)
 * PUT  {copy, submit?} — suntingan manusia (engine manual); lint dihitung ulang; submit=true → antrean review
 */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<{ note?: string }>(req).catch(() => ({} as { note?: string }));
  return await runCopy(supabaseAdmin(), params.id, { note: b.note ?? null });
});
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); const cid = await slotClient(params.id);
  const b = await body<{ copy: unknown; submit?: boolean }>(req), sb = supabaseServer();
  const slot = must(await sb.from("content_calendar").select("format,copy").eq("id", params.id).single()) as { format: string; copy: { few_shot_ids?: string[] } | null };
  const sp = await activeSpec(sb, cid);
  const copy = cleanCopy(b.copy, { engine: "manual", few_shot_ids: slot.copy?.few_shot_ids ?? [], spec_version: sp?.version ?? null }, sp!.spec, slot.format);
  const v = must(await sb.rpc("save_slot_copy", { p_slot: params.id, p_copy: copy, p_engine: "manual", p_submit: b.submit !== false }));
  return { version: v, lint: copy.lint };
});
