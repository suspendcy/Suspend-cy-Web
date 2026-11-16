import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { newToken, hashToken } from "@/lib/pitch/deck";
/** GET tautan pitching klien · POST {days?} buat tautan baru (token hanya ditampilkan sekali; yang disimpan hash-nya). */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  return { links: must(await supabaseServer().from("pitch_links").select("id,expires_at,revoked,views,last_viewed_at,created_at").eq("client_id", params.id).order("created_at", { ascending: false })) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  const b = await body<{ days?: number }>(req).catch(() => ({} as { days?: number }));
  const days = Math.min(30, Math.max(1, Math.round(Number(b.days) || 14))), token = newToken();
  must(await supabaseServer().from("pitch_links").insert({ client_id: params.id, token_hash: hashToken(token), expires_at: new Date(Date.now() + days * 864e5).toISOString(), created_by: me.id }));
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return { url: `${site}/pitch/${token}`, days };
});
