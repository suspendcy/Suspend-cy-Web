import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendMail } from "@/lib/email";
import { runBatch } from "./runner";
/** Jalankan job yang baru dibuat tanpa menunggu cron (best effort; cron tetap jadi jaring pengaman). */
export async function kickJobs() {
  try { await runBatch(supabaseAdmin(), { worker: `kick-${process.pid}`, limit: 5, mail: sendMail, site: process.env.NEXT_PUBLIC_SITE_URL ?? "" }); }
  catch (e) { console.warn("kickJobs:", e instanceof Error ? e.message : e); }
}
