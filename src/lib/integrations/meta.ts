import "server-only";
import { GRAPH, graphVersion } from "@/lib/publish/graph";
import { signState, readState } from "./instagram";
/**
 * Sambungan Instagram lewat Facebook Page (Facebook Login for Business) — wajib untuk UNGGAH OTOMATIS.
 * Setup sekali di developers.facebook.com: aplikasi tipe Business → produk "Facebook Login for Business" +
 * "Instagram Graph API". Isi META_APP_ID, META_APP_SECRET, redirect URI {SITE}/api/integrations/meta/callback.
 * Izin: instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement, business_management.
 * Opsional META_CONFIG_ID (konfigurasi Login for Business) menggantikan daftar scope.
 * Sebelum App Review disetujui, hanya akun yang terdaftar sebagai admin/developer/tester aplikasi yang bisa menyambung.
 * Token Page dari token pengguna jangka panjang tidak kedaluwarsa (kecuali password diganti / izin dicabut).
 */
export const META_SCOPES = ["instagram_basic", "instagram_content_publish", "pages_show_list", "pages_read_engagement", "business_management"];
export const metaEnabled = () => !!(process.env.META_APP_ID && process.env.META_APP_SECRET);
const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const redirectUri = () => `${site()}/api/integrations/meta/callback`;
export { signState as signMetaState, readState as readMetaState };

export function metaAuthorizeUrl(state: string) {
  const u = new URL(`https://www.facebook.com/${graphVersion()}/dialog/oauth`);
  const p: Record<string, string> = { client_id: process.env.META_APP_ID!, redirect_uri: redirectUri(), state, response_type: "code" };
  if (process.env.META_CONFIG_ID) p.config_id = process.env.META_CONFIG_ID; else p.scope = META_SCOPES.join(",");
  u.search = new URLSearchParams(p).toString();
  return u.toString();
}
async function j<T>(r: Response): Promise<T> {
  const x = (await r.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!r.ok || x.error) throw new Error((x.error?.message ?? `HTTP ${r.status}`).slice(0, 200));
  return x as T;
}
export type PageOption = { page_id: string; page_name: string; ig_user_id: string; username: string | null; token: string };
/** code → token pengguna → token jangka panjang → daftar Page yang punya akun IG Business/Creator. */
export async function metaExchange(code: string): Promise<{ pages: PageOption[]; scopes: string[] }> {
  const id = process.env.META_APP_ID!, secret = process.env.META_APP_SECRET!;
  const short = await j<{ access_token: string }>(await fetch(`${GRAPH("oauth/access_token")}?${new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirectUri(), code })}`));
  const long = await j<{ access_token: string }>(await fetch(`${GRAPH("oauth/access_token")}?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: id, client_secret: secret, fb_exchange_token: short.access_token })}`));
  const perms = await j<{ data: { permission: string; status: string }[] }>(await fetch(`${GRAPH("me/permissions")}?access_token=${encodeURIComponent(long.access_token)}`));
  const acc = await j<{ data: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } }[] }>(
    await fetch(`${GRAPH("me/accounts")}?${new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: long.access_token })}`));
  return {
    scopes: perms.data.filter((p) => p.status === "granted").map((p) => p.permission),
    pages: acc.data.filter((p) => p.instagram_business_account?.id).map((p) => ({ page_id: p.id, page_name: p.name, ig_user_id: p.instagram_business_account!.id, username: p.instagram_business_account!.username ?? null, token: p.access_token })),
  };
}
export const canPublish = (scopes: string[]) => ["instagram_basic", "instagram_content_publish"].every((s) => scopes.includes(s));
