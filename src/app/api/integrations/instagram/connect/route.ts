import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getMe } from "@/lib/auth";
import { igEnabled, signState, authorizeUrl } from "@/lib/integrations/instagram";
/** GET ?client=<id> — klien (pemilik akun IG) atau owner memulai izin Instagram. */
export async function GET(req: Request) {
  const u = new URL(req.url), cid = u.searchParams.get("client") ?? "", me = await getMe();
  const back = (q: string) => NextResponse.redirect(new URL(`/portal/${cid}/brand-kit?ig=${q}`, req.url));
  if (!me) return NextResponse.redirect(new URL(`/masuk?next=${encodeURIComponent(`/portal/${cid}/brand-kit`)}`, req.url));
  if (!igEnabled()) return back("off");
  const { data } = await supabaseServer().from("clients").select("id").eq("id", cid).maybeSingle();   // RLS: hanya klien sendiri / owner
  if (!data || !["klien", "owner"].includes(me.role)) return back("denied");
  return NextResponse.redirect(authorizeUrl(signState(cid, me.id)));
}
