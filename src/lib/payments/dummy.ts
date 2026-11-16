import { createHmac, timingSafeEqual } from "crypto";
import type { PaymentProvider } from "./provider";
/**
 * Gateway DUMMY untuk pengembangan: halaman /bayar/dummy/[paymentId] mensimulasikan bayar berhasil/gagal,
 * lalu memanggil webhook dengan tanda tangan HMAC-SHA256 — persis alur gateway sungguhan.
 */
export function signDummy(body: string) { return createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET ?? "dev-secret").update(body).digest("hex"); }
export const dummyProvider: PaymentProvider = {
  name: "dummy",
  async createCheckout({ paymentId }) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    return { providerRef: `DUMMY-${paymentId}`, checkoutUrl: `${site}/bayar/dummy/${paymentId}`, expiresAt: new Date(Date.now() + 24 * 3600e3).toISOString() };
  },
  async parseWebhook(req) {
    const raw = await req.text(), sig = req.headers.get("x-dummy-signature") ?? "", want = signDummy(raw);
    if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) throw Object.assign(new Error("Tanda tangan webhook tidak valid"), { status: 401 });
    const j = JSON.parse(raw) as { provider_ref: string; status: "paid" | "failed" | "expired"; amount: number; method?: string };
    return { providerRef: j.provider_ref, status: j.status, amount: Number(j.amount), method: j.method, raw: j };
  }
};
