import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
import { runDesign, resolveAssetHrefs } from "@/lib/design/agent";
/** GET semua versi desain slot (svg dengan URL aset 10 menit) · POST {variant?, note?} render versi baru sekarang. */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const rows = must(await supabaseServer().from("designs").select("id,version,frame,template,composition,width,height,svg,checks,support,engine,status,note,spec_version,copy_version,created_at").eq("slot_id", params.id).order("version", { ascending: false }).order("frame").limit(60)) as { svg: string }[];
  const svgs = await resolveAssetHrefs(supabaseAdmin(), rows.map((r) => r.svg));
  return { designs: rows.map((r, i) => ({ ...r, svg: svgs[i] })) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<{ variant?: number; note?: string }>(req).catch(() => ({} as { variant?: number; note?: string }));
  return await runDesign(supabaseAdmin(), params.id, { variant: b.variant == null ? undefined : Math.max(0, Math.round(Number(b.variant) || 0)), note: b.note?.slice(0, 500) ?? null, by: me.id });
});
