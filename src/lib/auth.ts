import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type Role = "owner" | "tim" | "klien";
export type Me = { id: string; email: string; name: string; role: Role; clientIds: string[] };

/** Pengguna yang sedang login beserta perannya (null bila belum login). */
export async function getMe(): Promise<Me | null> {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const [{ data: prof }, { data: mem }] = await Promise.all([
    sb.from("profiles").select("full_name, role, active").eq("id", user.id).single(),
    sb.from("client_members").select("client_id").eq("user_id", user.id)
  ]);
  if (!prof || prof.active === false) return null;
  return { id: user.id, email: user.email ?? "", name: prof.full_name || user.email || "", role: prof.role as Role, clientIds: (mem ?? []).map((m: { client_id: string }) => m.client_id) };
}

/** Untuk halaman: arahkan ke /masuk bila belum login, ke tempat yang sesuai bila perannya tidak cocok. */
export async function requireRole(roles: Role[], next = "/"): Promise<Me> {
  const me = await getMe();
  if (!me) redirect(`/masuk?next=${encodeURIComponent(next)}`);
  if (!roles.includes(me.role)) redirect(me.role === "klien" ? "/portal" : "/dashboard");
  return me;
}

/** Untuk API: kembalikan Me atau lempar HttpError. */
export async function apiRole(roles: Role[]): Promise<Me> {
  const me = await getMe();
  if (!me) throw new HttpError(401, "Silakan masuk dulu");
  if (!roles.includes(me.role)) throw new HttpError(403, "Anda tidak punya akses ke data ini");
  return me;
}

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
