import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getMe } from "@/lib/auth";
import { metaEnabled, signMetaState, metaAuthorizeUrl } from "@/lib/integrations/meta";
/** GET ?client=<id>&back=portal|dashboard — klien (pemilik akun) atau owner memulai Facebook Login untuk unggah otomatis. */
export async function GET(req: Request) {
  const u = new URL(req.url), cid = u.searchParams.get("client") ?? "", me = await getMe();
  const back = (q: string) => NextResponse.redirect(new URL(me?.role === "klien" ? `/portal/${cid}/brand-kit?meta=${q}` : `/dashboard/kalender?client=${cid}&meta=${q}`, req.url));
  if (!me) return NextResponse.redirect(new URL(`/masuk?next=${encodeURIComponent(`/portal/${cid}/brand-kit`)}`, req.url));
  if (!metaEnabled()) return back("off");
  const { data } = await supabaseServer().from("clients").select("id").eq("id", cid).maybeSingle();   // RLS: klien sendiri / owner
  if (!data || !["klien", "owner"].includes(me.role)) return back("denied");
  return NextResponse.redirect(metaAuthorizeUrl(signMetaState(cid, me.id)));
}
