import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import type { DbLike } from "@/lib/orchestrator/types";
/**
 * Instagram Graph API — "Instagram API with Instagram Login" (akun Bisnis/Kreator klien, dengan izin klien).
 * GRATIS, tetapi perlu sekali setup: buat aplikasi di developers.facebook.com → produk Instagram → isi
 * IG_APP_ID, IG_APP_SECRET, dan redirect URI {SITE}/api/integrations/instagram/callback. Scope: instagram_business_basic.
 * Sebelum aplikasi lolos App Review, hanya akun yang ditambahkan sebagai tester yang bisa menyambung.
 * Tanpa itu: klien mengunggah screenshot profil/feed di portal (alternatif manual).
 * Token disimpan di ig_connections (tidak bisa dibaca dari browser), diperpanjang otomatis sebelum habis.
 */
export const igEnabled = () => !!(process.env.IG_APP_ID && process.env.IG_APP_SECRET);
const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const redirectUri = () => `${site()}/api/integrations/instagram/callback`;
const secret = () => process.env.IG_APP_SECRET ?? process.env.CRON_SECRET ?? "dev";
/** state = clientId.userId.exp.sig — mencegah CSRF dan memastikan klien yang benar. */
export function signState(clientId: string, userId: string) {
  const body = `${clientId}.${userId}.${Date.now() + 15 * 60e3}`;
  return `${body}.${createHmac("sha256", secret()).update(body).digest("hex").slice(0, 32)}`;
}
export function readState(state: string): { clientId: string; userId: string } | null {
  const parts = state.split("."); if (parts.length !== 4) return null;
  const [c, u, exp, sig] = parts, want = createHmac("sha256", secret()).update(`${c}.${u}.${exp}`).digest("hex").slice(0, 32);
  if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want)) || Number(exp) < Date.now()) return null;
  return { clientId: c, userId: u };
}
export function authorizeUrl(state: string) {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.search = new URLSearchParams({ client_id: process.env.IG_APP_ID!, redirect_uri: redirectUri(), response_type: "code", scope: "instagram_business_basic", state }).toString();
  return u.toString();
}
async function j<T>(r: Response): Promise<T> { const x = await r.json(); if (!r.ok || (x as { error?: unknown }).error) throw new Error(JSON.stringify((x as { error?: unknown; error_message?: string }).error ?? (x as { error_message?: string }).error_message ?? r.status).slice(0, 200)); return x as T; }
/** code → token pendek → token panjang (±60 hari). */
export async function exchangeCode(code: string) {
  const short = await j<{ access_token: string; user_id: number | string }>(await fetch("https://api.instagram.com/oauth/access_token", { method: "POST",
    body: new URLSearchParams({ client_id: process.env.IG_APP_ID!, client_secret: process.env.IG_APP_SECRET!, grant_type: "authorization_code", redirect_uri: redirectUri(), code }) }));
  const long = await j<{ access_token: string; expires_in: number }>(await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(process.env.IG_APP_SECRET!)}&access_token=${encodeURIComponent(short.access_token)}`));
  return { token: long.access_token, expires: new Date(Date.now() + long.expires_in * 1000).toISOString(), userId: String(short.user_id) };
}
export async function fetchProfileAndMedia(token: string) {
  const prof = await j<Record<string, unknown>>(await fetch(`https://graph.instagram.com/me?fields=user_id,username,name,biography,followers_count,follows_count,media_count,account_type,profile_picture_url&access_token=${encodeURIComponent(token)}`));
  const media = await j<{ data: Record<string, unknown>[] }>(await fetch(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count,permalink&limit=30&access_token=${encodeURIComponent(token)}`));
  return { profile: prof, media: media.data ?? [] };
}
/** Ambil snapshot terbaru (dipakai Intake). Perpanjang token bila tinggal < 15 hari. */
export async function refreshInstagram(db: DbLike, clientId: string) {
  const { data: c } = await db.from("ig_connections").select("access_token,token_expires,revoked_at,via,ig_user_id").eq("client_id", clientId).maybeSingle();
  const conn = c as { access_token: string; token_expires: string | null; revoked_at: string | null; via: string; ig_user_id: string } | null;
  if (!conn || conn.revoked_at) throw new Error("Instagram belum tersambung");
  if (conn.via === "facebook_page") {
    // sambungan lewat Facebook Page: token Page, endpoint graph.facebook.com/{ig-user-id}
    const t = encodeURIComponent(conn.access_token), G = (p: string) => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/${p}`;
    const profile = await j<Record<string, unknown>>(await fetch(`${G(conn.ig_user_id)}?fields=username,name,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${t}`));
    const media = await j<{ data: Record<string, unknown>[] }>(await fetch(`${G(conn.ig_user_id + "/media")}?fields=id,caption,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count,permalink&limit=30&access_token=${t}`));
    await db.from("ig_snapshots").insert({ client_id: clientId, source: "graph_api", profile, media: media.data ?? [] });
    return { username: profile.username, media: (media.data ?? []).length };
  }
  let token = conn.access_token;
  if (conn.token_expires && Date.parse(conn.token_expires) - Date.now() < 15 * 864e5) {
    const r = await j<{ access_token: string; expires_in: number }>(await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`));
    token = r.access_token; await db.from("ig_connections").update({ access_token: token, token_expires: new Date(Date.now() + r.expires_in * 1000).toISOString() }).eq("client_id", clientId);
  }
  const snap = await fetchProfileAndMedia(token);
  await db.from("ig_snapshots").insert({ client_id: clientId, source: "graph_api", profile: snap.profile, media: snap.media });
  return { username: snap.profile.username, media: snap.media.length };
}
