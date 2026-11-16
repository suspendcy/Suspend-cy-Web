import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
/** Tujuan magic link: tukar kode dengan sesi, lalu arahkan sesuai peran. */
export async function GET(req: Request) {
  const u = new URL(req.url), code = u.searchParams.get("code"), next = u.searchParams.get("next");
  const sb = supabaseServer();
  if (code) await sb.auth.exchangeCodeForSession(code);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/masuk?error=link", req.url));
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  const home = p?.role === "klien" ? "/portal" : "/dashboard";
  return NextResponse.redirect(new URL(next && next.startsWith("/") ? next : home, req.url));
}
