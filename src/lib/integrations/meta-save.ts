import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Me } from "@/lib/auth";
import { canPublish, type PageOption } from "./meta";
import { kickJobs } from "@/lib/orchestrator/kick";
/** Simpan sambungan Page → IG (token Page hanya di server), lalu picu Intake untuk snapshot terbaru. */
export async function saveConnection(clientId: string, me: Me, p: PageOption, scopes: string[]) {
  const db = supabaseAdmin();
  const { error } = await db.from("ig_connections").upsert({
    client_id: clientId, ig_user_id: p.ig_user_id, username: p.username, access_token: p.token, token_expires: null, scopes,
    via: "facebook_page", page_id: p.page_id, page_name: p.page_name, can_publish: canPublish(scopes), last_error: null,
    checked_at: new Date().toISOString(), connected_by: me.id, connected_at: new Date().toISOString(), revoked_at: null,
  });
  if (error) throw new Error(error.message);
  await db.rpc("emit_event", { p_type: "ig.page_connected", p_client: clientId, p_payload: { username: p.username, page: p.page_name, source: "ig", refresh_ig: true } });
  await kickJobs();
}
