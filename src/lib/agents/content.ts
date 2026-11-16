import "server-only";
import type { DbLike } from "@/lib/orchestrator/types";
import type { CreativeSpec } from "./style-resolver";
import { planStrategy, todayWIB, type Quota, type StrategyPlan } from "./strategy";
import { pickFewShot, copyPrompt, cleanCopy, templateCopy, type Sample, type SlotCopy } from "./copywriter";
import { aiEnabled, callLlmJson } from "./llm";
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

export async function activeSpec(db: DbLike, clientId: string) {
  return q<{ version: number; spec: CreativeSpec } | null>(db.from("creative_specs").select("version,spec").eq("client_id", clientId).eq("kind", "client").eq("is_active", true).maybeSingle());
}
/** Periode bawaan: bulan berjalan; setelah tanggal 20 → bulan depan (WIB). */
export function defaultPeriod(now = new Date()) {
  const j = new Date(now.getTime() + 7 * 3600e3); let y = j.getUTCFullYear(), m = j.getUTCMonth() + 1;
  if (j.getUTCDate() > 20) { m++; if (m > 12) { m = 1; y++; } }
  return `${y}-${String(m).padStart(2, "0")}`;
}
/** Agent Strategi: susun (atau susun ulang) rencana periode. Strategi yang sudah disetujui tidak ditimpa kecuali force. */
/** note = catatan revisi Gerbang 1 (AI memakainya; tanpa AI dicatat di rasional untuk disunting manual). */
export async function runStrategy(db: DbLike, clientId: string, period: string, opts: { force?: boolean; jobId?: string; note?: string | null } = {}) {
  const sp = await activeSpec(db, clientId); if (!sp) throw new Error("Creative Spec belum ada");
  const quota = await q<Quota>(db.rpc("client_quota", { p_client: clientId }));
  if (!Object.values(quota).some((n) => (n ?? 0) > 0)) return { skipped: "Paket klien tidak punya kuota konten" };
  const cur = await q<{ id: string; status: string } | null>(db.from("strategies").select("id,status").eq("client_id", clientId).eq("period", period).maybeSingle());
  if (cur && cur.status === "approved" && !opts.force) return { skipped: "Strategi periode ini sudah disetujui" };
  let plan: StrategyPlan = planStrategy(sp.spec, quota, period, { from: todayWIB() }), engine: "rules" | "ai" = "rules";
  if (aiEnabled()) { // AI hanya memperhalus tema mingguan, struktur tetap
    try {
      const { data } = await callLlmJson<{ themes: string[] }>(db, { purpose: "strategy", clientId, jobId: opts.jobId, maxTokens: 800,
        system: "Kamu strategist konten di agensi Suspend-cy. Bahasa Indonesia natural. Jangan mengarang promo/angka. Balas HANYA JSON.",
        prompt: `Brand: ${sp.spec.client.name} (${sp.spec.client.line}). Tone: ${sp.spec.locked_brand.tone.summary}. Audiens: ${sp.spec.locked_brand.audience.primary}.\n${opts.note ? `Catatan revisi dari reviewer (wajib diikuti): ${opts.note}\n` : ""}Minggu & pilar fokus:\n${plan.weeks.map((w) => `- Minggu ${w.week} (${w.start}–${w.end}) pilar ${w.focus_pillar}${w.moment ? `, momen ${w.moment}` : ""}`).join("\n")}\nTulis satu tema mingguan yang spesifik untuk brand ini (≤ 14 kata) per minggu. JSON: {"themes":["…"]}` });
      if (Array.isArray(data.themes) && data.themes.length) { plan = planStrategy(sp.spec, quota, period, { from: todayWIB(), themes: data.themes.map((t) => String(t).slice(0, 140)) }); engine = "ai"; }
    } catch { /* tetap pakai aturan */ }
  }
  if (opts.note) plan.rationale.unshift(engine === "ai" ? `Versi revisi mengikuti catatan: "${opts.note}"` : `Catatan revisi: "${opts.note}" — mesin aturan tidak bisa menafsirkan catatan; sunting porsi/tema manual sebelum disetujui.`);
  const row = { client_id: clientId, period, plan, quota, spec_version: sp.version, engine, status: "draft", updated_at: new Date().toISOString() };
  if (cur) await q(db.from("strategies").update(row).eq("id", cur.id)); else await q(db.from("strategies").insert(row));
  return { period, slots: plan.slots.length, engine };
}
/** Agent Copywriter untuk satu slot → save_slot_copy (antrean review). */
export async function runCopy(db: DbLike, slotId: string, opts: { note?: string | null; jobId?: string } = {}) {
  const slot = await q<{ id: string; client_id: string; format: string; pillar: string | null; theme: string | null; objective: string | null; publish_at: string | null; title: string | null; copy: SlotCopy | null; copy_status: string; copy_note: string | null }>(
    db.from("content_calendar").select("id,client_id,format,pillar,theme,objective,publish_at,title,copy,copy_status,copy_note").eq("id", slotId).single());
  if (slot.copy_status === "approved") return { skipped: "Copy sudah disetujui" };
  const sp = await activeSpec(db, slot.client_id); if (!sp) throw new Error("Creative Spec belum ada");
  const samples = await q<Sample[]>(db.from("writing_samples").select("id,text,kind,source,featured").eq("client_id", slot.client_id).limit(40));
  const shots = pickFewShot(samples, 5);
  const sIn = { id: slot.id, format: slot.format as never, pillar: slot.pillar, theme: slot.theme, objective: slot.objective, date: slot.publish_at?.slice(0, 10) ?? null, title: slot.title, note: opts.note ?? slot.copy_note, previous: slot.copy };
  let copy: SlotCopy;
  if (aiEnabled()) {
    const { system, prompt } = copyPrompt(sp.spec, sIn, shots);
    const { data } = await callLlmJson(db, { purpose: "copy", clientId: slot.client_id, jobId: opts.jobId, system, prompt, maxTokens: 2500 });
    copy = cleanCopy(data, { engine: "ai", few_shot_ids: shots.map((x) => x.id), spec_version: sp.version }, sp.spec, slot.format);
  } else { copy = templateCopy(sp.spec, sIn, shots); copy.spec_version = sp.version; }
  const v = await q<number>(db.rpc("save_slot_copy", { p_slot: slot.id, p_copy: copy, p_engine: copy.engine, p_submit: true }));
  return { slot: slot.id, version: v, engine: copy.engine, lint: copy.lint.length, few_shot: shots.length };
}
