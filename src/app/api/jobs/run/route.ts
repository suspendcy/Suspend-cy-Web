import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendMail } from "@/lib/email";
import { runBatch } from "@/lib/orchestrator/runner";
/** POST/GET /api/jobs/run — worker orchestrator. Dipanggil cron (Vercel Cron / pg_cron) dengan header Authorization: Bearer CRON_SECRET. */
async function run(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const results = await runBatch(supabaseAdmin(), { worker: `cron-${Date.now()}`, limit: 20, mail: sendMail, site: process.env.NEXT_PUBLIC_SITE_URL ?? "" });
  return NextResponse.json({ ran: results.length, ok: results.filter((r) => r.ok).length, results });
}
export const POST = run;
export const GET = run;
export const dynamic = "force-dynamic";
