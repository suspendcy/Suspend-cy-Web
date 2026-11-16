import { timingSafeEqual } from "crypto";
import type { PaymentProvider } from "./provider";
/**
 * XENDIT — Invoice API (halaman bayar Xendit: Virtual Account + QRIS opsional).
 * Env: XENDIT_SECRET_KEY, XENDIT_CALLBACK_TOKEN (Dashboard → Settings → Webhooks), XENDIT_VA_BANKS="BCA,BNI,BRI,MANDIRI,PERMATA", PAYMENT_QRIS=on|off.
 * Webhook: POST /api/payments/webhook/xendit, header x-callback-token wajib sama.
 */
const banks = () => (process.env.XENDIT_VA_BANKS || "BCA,BNI,BRI,MANDIRI,PERMATA").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
export const xenditProvider: PaymentProvider = {
  name: "xendit",
  async createCheckout({ paymentId, invoiceNumber, amount, customer }) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const methods = [...banks(), ...(process.env.PAYMENT_QRIS === "on" ? ["QRIS"] : [])];
    const r = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST", headers: { authorization: "Basic " + Buffer.from(`${process.env.XENDIT_SECRET_KEY}:`).toString("base64"), "content-type": "application/json" },
      body: JSON.stringify({ external_id: paymentId, amount: Math.round(amount), description: `Pembayaran ${invoiceNumber} · Suspend-cy`, payer_email: customer.email || undefined, customer: { given_names: customer.name || "Klien" },
        payment_methods: methods, invoice_duration: 7 * 86400, currency: "IDR", success_redirect_url: `${site}/bayar/selesai`, failure_redirect_url: `${site}/bayar/selesai?gagal=1` })
    });
    const j = (await r.json()) as { id?: string; invoice_url?: string; expiry_date?: string; message?: string };
    if (!r.ok || !j.invoice_url) throw new Error(`Xendit: ${j.message ?? r.status}`);
    return { providerRef: paymentId, checkoutUrl: j.invoice_url, expiresAt: j.expiry_date ?? new Date(Date.now() + 7 * 864e5).toISOString() };
  },
  async parseWebhook(req) {
    const tok = req.headers.get("x-callback-token") ?? "", want = process.env.XENDIT_CALLBACK_TOKEN ?? "";
    if (!want || tok.length !== want.length || !timingSafeEqual(Buffer.from(tok), Buffer.from(want))) throw Object.assign(new Error("Token callback Xendit tidak valid"), { status: 401 });
    const j = (await req.json()) as { external_id: string; status: string; paid_amount?: number; amount?: number; payment_method?: string; payment_channel?: string };
    const st = j.status === "PAID" || j.status === "SETTLED" ? "paid" : j.status === "EXPIRED" ? "expired" : "failed";
    return { providerRef: j.external_id, status: st, amount: Number(j.paid_amount ?? j.amount ?? 0), method: [j.payment_method, j.payment_channel].filter(Boolean).join(" ").toLowerCase() || undefined, raw: j };
  }
};
