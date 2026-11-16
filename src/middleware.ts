import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
/** Menyegarkan sesi Supabase di setiap request & menutup /dashboard dan /portal bagi yang belum login. Peran dicek lagi di layout & RLS. */
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: { headers: req.headers } });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      get: (n: string) => req.cookies.get(n)?.value,
      set: (n: string, v: string, o: CookieOptions) => { req.cookies.set({ name: n, value: v, ...o }); res = NextResponse.next({ request: { headers: req.headers } }); res.cookies.set({ name: n, value: v, ...o }); },
      remove: (n: string, o: CookieOptions) => { req.cookies.set({ name: n, value: "", ...o }); res = NextResponse.next({ request: { headers: req.headers } }); res.cookies.set({ name: n, value: "", ...o }); }
    }
  });
  const { data: { user } } = await sb.auth.getUser();
  const p = req.nextUrl.pathname;
  if (!user && (p.startsWith("/dashboard") || p.startsWith("/portal"))) {
    const u = req.nextUrl.clone(); u.pathname = "/masuk"; u.search = `?next=${encodeURIComponent(p)}`;
    return NextResponse.redirect(u);
  }
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/portal/:path*", "/masuk"] };
