import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/**
 * POST (klien) {client_id, invoice_id, name, role, quote, rating, consent: named|anon|private, highlights[]}
 *   Form terbuka setelah bukti bayar dikirim / gateway lunas. Tampil publik hanya bila diizinkan DAN jadwal tayang periode itu selesai.
 * GET  (owner) ?status= → daftar testimoni untuk ditinjau (isi tidak disunting).
 */
export const POST = route(async (req: Request) => {
  await apiRole(["klien"]);
  const b = await body<{ client_id: string; invoice_id: string; name: string; role?: string; quote: string; rating: number; consent: string; highlights?: string[] }>(req);
  const q = String(b.quote ?? "").trim();
  if (q.length < 10) throw new HttpError(400, "Mohon tulis minimal 10 karakter. Satu kalimat sudah cukup.");
  if (q.length > 600) throw new HttpError(400, "Maksimal 600 karakter.");
  return must(await supabaseServer().rpc("submit_testimonial", {
    p_client: b.client_id, p_invoice: b.invoice_id, p_name: String(b.name ?? "").slice(0, 80), p_role: String(b.role ?? "").slice(0, 120),
    p_quote: q, p_rating: Math.round(Number(b.rating)), p_consent: b.consent, p_highlights: (b.highlights ?? []).map((h) => String(h).slice(0, 80)).slice(0, 5),
  }));
});
export const GET = route(async (req: Request) => {
  await apiRole(["owner"]);
  const st = new URL(req.url).searchParams.get("status");
  let q = supabaseServer().from("testimonials").select("id,client_id,name,role,quote,rating,consent_mode,status,period,highlights,shown_at,hidden_reason,created_at,clients(name)").order("created_at", { ascending: false }).limit(100);
  if (st) q = q.eq("status", st);
  return { testimonials: must(await q) };
});
