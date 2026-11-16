import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
const KINDS = ["fee_proyek", "gaji", "freelance", "tools", "operasional", "iklan", "lainnya"];
/** POST {spent_on, kind, member_id?|payee?, client_id?, amount, note?} — catat biaya tim/operasional (owner). */
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ spent_on?: string; kind: string; member_id?: string; payee?: string; client_id?: string; amount: number; note?: string }>(req);
  if (!KINDS.includes(b.kind)) throw new HttpError(400, "Jenis biaya tidak dikenal");
  if (!(Number(b.amount) > 0)) throw new HttpError(400, "Nominal harus lebih dari 0");
  if (!b.member_id && !(b.payee ?? "").trim()) throw new HttpError(400, "Pilih anggota tim atau isi nama penerima");
  const r = must(await supabaseServer().from("team_costs").insert({ spent_on: b.spent_on || undefined, kind: b.kind, member_id: b.member_id || null, payee: b.payee?.slice(0, 80) || null, client_id: b.client_id || null, amount: Math.round(Number(b.amount)), note: b.note?.slice(0, 300) || null }).select("id").single()) as { id: string };
  return { id: r.id };
});
