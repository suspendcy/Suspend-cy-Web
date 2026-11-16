import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { paymentProvider } from "@/lib/payments/provider";
/** POST /api/payments/checkout {invoice_id, method?: "gateway"|"manual"} — sesi bayar via gateway (VA/QRIS) atau transfer manual (unggah bukti). */
export const POST = route(async (req: Request) => {
  const me = await apiRole(["owner", "klien"]);
  const { invoice_id, method } = await body<{ invoice_id: string; method?: string }>(req);
  const inv = must(await supabaseServer().from("invoices").select("id,number,total,status,client_id").eq("id", invoice_id).maybeSingle()) as { id: string; number: string; total: number; status: string; client_id: string } | null;
  if (!inv) throw new HttpError(404, "Invoice tidak ditemukan");                    // RLS: klien hanya invoice miliknya
  if (inv.status !== "issued") throw new HttpError(400, inv.status === "paid" ? "Invoice ini sudah lunas" : "Invoice belum diterbitkan");
  // Tahap 5: klien melihat feed mockup (dan mockup 3D untuk paket packaging) sebelum membayar
  const rd = must(await supabaseAdmin().rpc("pitch_readiness", { p_client: inv.client_id })) as { ready: boolean };
  if (!rd.ready) throw new HttpError(409, "Desain dan mockup Anda sedang kami siapkan. Pembayaran dibuka setelah Anda melihatnya di halaman presentasi.");
  const prov = paymentProvider(method === "manual" ? "manual" : undefined), admin = supabaseAdmin();
  // Pakai ulang sesi yang masih menunggu supaya tidak ada pembayaran ganda untuk invoice yang sama
  const { data: open } = await admin.from("payments").select("id,checkout_url").eq("invoice_id", inv.id).eq("provider", prov.name).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (open?.checkout_url) return { payment_id: open.id, checkout_url: open.checkout_url, reused: true };
  const id = crypto.randomUUID();
  const co = await prov.createCheckout({ paymentId: id, invoiceNumber: inv.number, amount: Number(inv.total), customer: { name: me.name, email: me.email } });
  must(await admin.from("payments").insert({ id, invoice_id: inv.id, provider: prov.name, provider_ref: co.providerRef, amount: inv.total, status: "pending", checkout_url: co.checkoutUrl, expires_at: co.expiresAt, created_by: me.id }));
  return { payment_id: id, checkout_url: co.checkoutUrl, expires_at: co.expiresAt };
});
