import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getMe } from "@/lib/auth";
import { readState, exchangeCode, fetchProfileAndMedia } from "@/lib/integrations/instagram";
import { kickJobs } from "@/lib/orchestrator/kick";
/** Tujuan redirect Instagram: tukar kode → token panjang → simpan (server) → snapshot → event ig.connected → Intake. */
export async function GET(req: Request) {
  const u = new URL(req.url), st = readState(u.searchParams.get("state") ?? ""), me = await getMe();
  const to = (cid: string, q: string) => NextResponse.redirect(new URL(`/portal/${cid}/brand-kit?ig=${q}`, req.url));
  if (!st || !me || me.id !== st.userId) return NextResponse.redirect(new URL("/portal?ig=invalid", req.url));
  if (u.searchParams.get("error")) return to(st.clientId, "cancelled");
  try {
    const t = await exchangeCode(u.searchParams.get("code") ?? ""), db = supabaseAdmin();
    const snap = await fetchProfileAndMedia(t.token);
    await db.from("ig_connections").upsert({ client_id: st.clientId, ig_user_id: t.userId, username: String(snap.profile.username ?? ""), access_token: t.token, token_expires: t.expires, scopes: ["instagram_business_basic"], connected_by: me.id, connected_at: new Date().toISOString(), revoked_at: null });
    await db.from("ig_snapshots").insert({ client_id: st.clientId, source: "graph_api", profile: snap.profile, media: snap.media });
    await db.rpc("emit_event", { p_type: "ig.connected", p_client: st.clientId, p_payload: { username: snap.profile.username ?? null } });
    await kickJobs();
    return to(st.clientId, "ok");
  } catch (e) { console.error("instagram callback", e); return to(st.clientId, "error"); }
}
