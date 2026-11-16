import "server-only";
import type { DbLike } from "@/lib/orchestrator/types";
/**
 * Penyedia AI untuk agen. AI_PROVIDER:
 *  • "none" (bawaan, gratis): agen memakai aturan + template; hasil ditandai perlu dicek manusia.
 *  • "anthropic": Claude API (berbayar per pemakaian). Isi ANTHROPIC_API_KEY, opsional AI_MODEL,
 *    AI_PRICE_IN_PER_MTOK & AI_PRICE_OUT_PER_MTOK (USD) supaya biaya tercatat akurat di ai_runs.
 * Setiap panggilan dicatat di ai_runs: input, output, token, biaya, latensi, status.
 */
export type LlmImage = { url: string };
export type LlmCall = { purpose: string; clientId: string | null; jobId?: string | null; system: string; prompt: string; images?: LlmImage[]; maxTokens?: number };
export const aiEnabled = () => (process.env.AI_PROVIDER ?? "none") === "anthropic" && !!process.env.ANTHROPIC_API_KEY;
export const aiModel = () => process.env.AI_MODEL || "claude-sonnet-5-5";

export async function callLlmJson<T = unknown>(db: DbLike, c: LlmCall): Promise<{ data: T; runId: string | null }> {
  if (!aiEnabled()) throw new Error("AI belum diaktifkan (AI_PROVIDER=none)");
  const t0 = Date.now(), model = aiModel();
  const content = [...(c.images ?? []).slice(0, 6).map((i) => ({ type: "image", source: { type: "url", url: i.url } })), { type: "text", text: c.prompt }];
  let out: { content?: { type: string; text?: string }[]; usage?: { input_tokens: number; output_tokens: number }; error?: { message: string } } = {};
  let status: "ok" | "error" = "ok", err: string | null = null, parsed: T | null = null;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: c.maxTokens ?? 3000, temperature: 0.3, system: c.system, messages: [{ role: "user", content }] })
    });
    out = await r.json();
    if (!r.ok) throw new Error(out.error?.message ?? `HTTP ${r.status}`);
    const text = (out.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("");
    const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error("Jawaban AI bukan JSON");
    parsed = JSON.parse(m[0]) as T;
  } catch (e) { status = "error"; err = (e as Error).message; }
  const inTok = out.usage?.input_tokens ?? 0, outTok = out.usage?.output_tokens ?? 0;
  const cost = (inTok * Number(process.env.AI_PRICE_IN_PER_MTOK ?? 0) + outTok * Number(process.env.AI_PRICE_OUT_PER_MTOK ?? 0)) / 1e6;
  const { data: run } = await db.from("ai_runs").insert({ job_id: c.jobId ?? null, client_id: c.clientId, purpose: c.purpose, provider: "anthropic", model,
    input: { system: c.system.slice(0, 4000), prompt: c.prompt.slice(0, 20000), images: (c.images ?? []).length }, output: parsed ?? { raw: (out.content ?? []).map((b) => b.text).join("").slice(0, 4000) },
    input_tokens: inTok, output_tokens: outTok, cost_usd: cost, latency_ms: Date.now() - t0, status, error: err }).select("id").single();
  if (status === "error" || !parsed) throw new Error(`AI gagal: ${err}`);
  return { data: parsed, runId: (run as { id: string } | null)?.id ?? null };
}
