import { createHash, timingSafeEqual } from "crypto";
import type { PaymentProvider } from "./provider";
/**
 * MIDTRANS — Snap (halaman bayar Midtrans: Virtual Account + QRIS opsional).
 * Env: MIDTRANS_SERVER_KEY, MIDTRANS_PRODUCTION=true|false, PAYMENT_QRIS=on|off.
 * Webhook (Payment Notification URL): POST /api/payments/webhook/midtrans — signature_key = SHA512(order_id + status_code + gross_amount + server_key).
 */
const base = () => (process.env.MIDTRANS_PRODUCTION === "true" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com");
export function midtransSignature(orderId: string, statusCode: string, gross: string) { return createHash("sha512").update(orderId + statusCode + gross + (process.env.MIDTRANS_SERVER_KEY ?? "")).digest("hex"); }
export const midtransProvider: PaymentProvider = {
  name: "midtrans",
  async createCheckout({ paymentId, invoiceNumber, amount, customer }) {
    const enabled = ["bca_va", "bni_va", "bri_va", "permata_va", "echannel", "other_va", ...(process.env.PAYMENT_QRIS === "on" ? ["other_qris"] : [])];
    const r = await fetch(`${base()}/snap/v1/transactions`, {
      method: "POST", headers: { authorization: "Basic " + Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64"), "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ transaction_details: { order_id: paymentId, gross_amount: Math.round(amount) }, item_details: [{ id: invoiceNumber, name: `Invoice ${invoiceNumber}`.slice(0, 50), price: Math.round(amount), quantity: 1 }],
        customer_details: { first_name: customer.name || "Klien", email: customer.email || undefined }, enabled_payments: enabled, expiry: { unit: "day", duration: 7 } })
    });
    const j = (await r.json()) as { token?: string; redirect_url?: string; error_messages?: string[] };
    if (!r.ok || !j.redirect_url) throw new Error(`Midtrans: ${(j.error_messages ?? []).join("; ") || r.status}`);
    return { providerRef: paymentId, checkoutUrl: j.redirect_url, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() };
  },
  async parseWebhook(req) {
    const j = (await req.json()) as { order_id: string; status_code: string; gross_amount: string; signature_key: string; transaction_status: string; fraud_status?: string; payment_type?: string; va_numbers?: { bank: string }[] };
    const want = midtransSignature(j.order_id, j.status_code, j.gross_amount);
    if (!j.signature_key || j.signature_key.length !== want.length || !timingSafeEqual(Buffer.from(j.signature_key), Buffer.from(want))) throw Object.assign(new Error("Signature Midtrans tidak valid"), { status: 401 });
    const t = j.transaction_status, ok = t === "settlement" || (t === "capture" && (j.fraud_status ?? "accept") === "accept");
    const st = ok ? "paid" : t === "expire" ? "expired" : t === "pending" ? "pending" : "failed";
    return { providerRef: j.order_id, status: st as "paid" | "failed" | "expired", amount: Number(j.gross_amount), method: [j.payment_type, j.va_numbers?.[0]?.bank].filter(Boolean).join(" ") || undefined, raw: j };
  }
};
