import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getMe } from "@/lib/auth";
import { canPublish, type PageOption } from "@/lib/integrations/meta";
import { saveConnection } from "@/lib/integrations/meta-save";
/** POST form {k, page} — pilih Page (token tidak pernah dikirim ke browser; hanya id Page). */
export async function POST(req: Request) {
  const f = await req.formData(), k = String(f.get("k") ?? ""), page = String(f.get("page") ?? ""), me = await getMe();
  if (!me || !/^[0-9a-f-]{36}$/.test(k)) return NextResponse.redirect(new URL("/portal?meta=invalid", req.url), 303);
  const db = supabaseAdmin();
  const { data } = await db.from("ig_connect_pending").select("client_id,user_id,pages,scopes,expires_at").eq("id", k).maybeSingle();
  const p = data as { client_id: string; user_id: string; pages: PageOption[]; scopes: string[]; expires_at: string } | null;
  if (!p || p.user_id !== me.id || Date.parse(p.expires_at) < Date.now()) return NextResponse.redirect(new URL("/portal?meta=expired", req.url), 303);
  const pick = p.pages.find((x) => x.page_id === page);
  const back = (q: string) => NextResponse.redirect(new URL(me.role === "klien" ? `/portal/${p.client_id}/brand-kit?meta=${q}` : `/dashboard/kalender?client=${p.client_id}&meta=${q}`, req.url), 303);
  if (!pick) return back("error");
  await saveConnection(p.client_id, me, pick, p.scopes);
  await db.from("ig_connect_pending").delete().eq("id", k);
  return back(canPublish(p.scopes) ? "ok" : "noperm");
}
