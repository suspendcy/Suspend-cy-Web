import { handlers } from "./handlers";
import type { Ctx, DbLike, Job } from "./types";
import { normalizeWa } from "@/lib/wa";
/**
 * Menjalankan satu batch job: claim (SKIP LOCKED, aman paralel) → handler → complete/fail.
 * Dipanggil oleh /api/jobs/run (cron tiap menit) dan "ditendang" langsung setelah event dari API.
 */
export async function runBatch(db: DbLike, opts: { worker: string; limit?: number; timeoutMs?: number; mail: Ctx["mail"]; site: string }) {
  const { data: jobs, error } = await db.rpc("claim_jobs", { p_worker: opts.worker, p_limit: opts.limit ?? 10 });
  if (error) throw new Error(error.message);
  const out: { id: string; type: string; ok: boolean; error?: string }[] = [];
  for (const job of (jobs ?? []) as Job[]) {
    const log: Ctx["log"] = async (message, data, level = "info") => { await db.from("job_logs").insert({ job_id: job.id, message, data: data ?? null, level }); };
    const mail: Ctx["mail"] = async (m) => {
      // Anti-dobel: kunci dicatat sebelum kirim; bila kirim gagal kunci dilepas supaya retry bisa mengirim lagi.
      if (m.idempotencyKey) {
        const { error: dup } = await db.from("sent_mails").insert({ idem_key: m.idempotencyKey });
        if (dup) { await log(`email "${m.subject}" sudah pernah terkirim, dilewati`); return { skipped: "duplicate" }; }
      }
      try { const r = await opts.mail(m); await log(`email "${m.subject}" → ${m.to}`, r); return r; }
      catch (e) { if (m.idempotencyKey) await db.from("sent_mails").delete().eq("idem_key", m.idempotencyKey); throw e; }
    };
    const wa: Ctx["wa"] = async ({ clientId, to, body, purpose, key }) => {
      const n = normalizeWa(to); if (!n) { await log(`nomor WA tidak valid: ${to}`, null, "warn"); return { queued: false, reason: "nomor tidak valid" }; }
      const { error: e } = await db.from("wa_outbox").upsert({ client_id: clientId, to_number: n, body: body.slice(0, 2000), purpose, idem_key: key }, { onConflict: "idem_key", ignoreDuplicates: true });
      if (e) throw new Error(e.message);
      await log(`WA siap kirim (${purpose}) → ${n}`); return { queued: true };
    };
    const ctx: Ctx = { db, log, site: opts.site, mail, wa };
    const h = handlers[job.type];
    try {
      if (!h) throw new Error(`Handler "${job.type}" belum ada`);
      const result = await withTimeout(h(job, ctx), opts.timeoutMs ?? 25_000);
      await db.rpc("complete_job", { p_id: job.id, p_result: (result ?? null) as unknown as Record<string, unknown> });
      out.push({ id: job.id, type: job.type, ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.rpc("fail_job", { p_id: job.id, p_error: msg.slice(0, 500) });
      out.push({ id: job.id, type: job.type, ok: false, error: msg });
    }
  }
  return out;
}
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`timeout ${ms} ms`)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
}
