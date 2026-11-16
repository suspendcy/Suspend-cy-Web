import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getMe } from "@/lib/auth";
import { readMetaState, metaExchange, canPublish } from "@/lib/integrations/meta";
import { saveConnection } from "@/lib/integrations/meta-save";
/** Kembali dari Facebook: tukar kode → daftar Page ber-IG. Satu Page → langsung tersimpan; beberapa → halaman pilih Page. */
export async function GET(req: Request) {
  const u = new URL(req.url), st = readMetaState(u.searchParams.get("state") ?? ""), me = await getMe();
  if (!st || !me || me.id !== st.userId) return NextResponse.redirect(new URL("/portal?meta=invalid", req.url));
  const to = (q: string) => NextResponse.redirect(new URL(me.role === "klien" ? `/portal/${st.clientId}/brand-kit?meta=${q}` : `/dashboard/kalender?client=${st.clientId}&meta=${q}`, req.url));
  if (u.searchParams.get("error")) return to("cancelled");
  try {
    const r = await metaExchange(u.searchParams.get("code") ?? "");
    if (!r.pages.length) return to("nopage");
    if (r.pages.length === 1) { await saveConnection(st.clientId, me, r.pages[0], r.scopes); return to(canPublish(r.scopes) ? "ok" : "noperm"); }
    const { data } = await supabaseAdmin().from("ig_connect_pending").insert({ client_id: st.clientId, user_id: me.id, pages: r.pages, scopes: r.scopes }).select("id").single();
    return NextResponse.redirect(new URL(`/integrasi/instagram?k=${(data as { id: string }).id}`, req.url));
  } catch (e) { console.error("meta callback", e); return to("error"); }
}
