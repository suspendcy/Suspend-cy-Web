import { NextResponse } from "next/server";
import { HttpError } from "@/lib/auth";

/** Bungkus handler API: semua error jadi JSON {error} dengan status yang tepat dan pesan ramah. */
export function route<T extends unknown[]>(fn: (...args: T) => Promise<Response | unknown>) {
  return async (...args: T) => {
    try {
      const out = await fn(...args);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e: unknown) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, fields: (e as HttpError & { fields?: Record<string, string> }).fields }, { status: e.status });
      const pg = e as { code?: string; message?: string };
      // error dari database (RAISE EXCEPTION / RLS) → 400/403 dengan pesan aslinya
      if (pg?.code === "42501") return NextResponse.json({ error: "Anda tidak punya akses untuk aksi ini" }, { status: 403 });
      if (pg?.code && /^(22|23|P0|54)/.test(pg.code)) return NextResponse.json({ error: pg.message }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi sebentar lagi." }, { status: 500 });
    }
  };
}
/** Lempar error database supaya ditangani route(). */
export function must<T>(r: { data: T | null; error: { code?: string; message: string } | null }): T {
  if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });
  return r.data as T;
}
export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, "Format data tidak valid"); }
}
