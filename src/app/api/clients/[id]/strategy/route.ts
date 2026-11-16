import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { runStrategy, activeSpec, defaultPeriod } from "@/lib/agents/content";
import { planStrategy, todayWIB, type Quota } from "@/lib/agents/strategy";
/**
 * GET  ?period=YYYY-MM — strategi + kuota + slot kalender periode itu (owner, tim yang ditugaskan)
 * POST {period, force?} — jalankan Agent Strategi sekarang
 * PUT  {period, shares?: number[], themes?: string[]} — sunting porsi pilar / tema mingguan → slot dihitung ulang (engine manual)
 */
const per = (v: unknown) => { const p = String(v ?? "") || defaultPeriod(); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p)) throw new HttpError(400, "Periode harus YYYY-MM"); return p; };
export const GET = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const period = per(new URL(req.url).searchParams.get("period")), sb = supabaseServer();
  const [st, quota, slots] = await Promise.all([
    sb.from("strategies").select("*").eq("client_id", params.id).eq("period", period).maybeSingle(),
    sb.rpc("client_quota", { p_client: params.id }),
    sb.from("content_calendar").select("id,publish_at,format,pillar,theme,objective,week,title,status,copy_status,copy_version").eq("client_id", params.id).eq("period", period).order("publish_at")
  ]);
  return { period, strategy: must(st), quota: must(quota), slots: must(slots) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  const b = await body<{ period?: string; force?: boolean }>(req);
  return await runStrategy(supabaseAdmin(), params.id, per(b.period), { force: !!b.force });
});
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  const b = await body<{ period?: string; shares?: number[]; themes?: string[] }>(req), period = per(b.period), sb = supabaseServer();
  const sp = await activeSpec(sb, params.id); if (!sp) throw new HttpError(400, "Creative Spec belum ada");
  const shares = (b.shares ?? []).map((x) => Math.max(0, Math.round(Number(x) || 0)));
  if (shares.length && shares.reduce((a, x) => a + x, 0) !== 100) throw new HttpError(400, "Total porsi pilar harus 100%");
  const quota = must(await sb.rpc("client_quota", { p_client: params.id })) as Quota;
  const plan = planStrategy(sp.spec, quota, period, { from: todayWIB(), shares: shares.length ? shares : undefined, themes: (b.themes ?? []).map((t) => String(t).slice(0, 160)) });
  const cur = must(await sb.from("strategies").select("id").eq("client_id", params.id).eq("period", period).maybeSingle()) as { id: string } | null;
  const row = { client_id: params.id, period, plan, quota, spec_version: sp.version, engine: "manual", status: "draft", updated_at: new Date().toISOString() };
  must(cur ? await sb.from("strategies").update(row).eq("id", cur.id) : await sb.from("strategies").insert(row));
  return { saved: true, slots: plan.slots.length };
});
