import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Klien service role: MELEWATI RLS. Hanya untuk worker orchestrator, webhook pembayaran,
 * dan verifikasi pendaftaran. Jangan pernah dipakai dari kode yang berjalan di browser.
 */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
