import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/** Klien Supabase untuk Server Component / Route Handler, memakai sesi pengguna (RLS berlaku). */
export function supabaseServer() {
  const store = cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      get: (name: string) => store.get(name)?.value,
      set: (name: string, value: string, options: CookieOptions) => {
        try { store.set({ name, value, ...options }); } catch { /* dipanggil dari Server Component: abaikan */ }
      },
      remove: (name: string, options: CookieOptions) => {
        try { store.set({ name, value: "", ...options }); } catch { /* idem */ }
      }
    }
  });
}
