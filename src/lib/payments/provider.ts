/** Kontrak gateway pembayaran. Implementasi nyata (Xendit/Midtrans/Tripay) cukup memenuhi interface ini. */
export type Checkout = { providerRef: string; checkoutUrl: string; expiresAt: string };
export type WebhookResult = { providerRef: string; status: "paid" | "failed" | "expired" | "pending"; amount: number; method?: string; raw: unknown };
export interface PaymentProvider {
  name: "manual" | "dummy" | "xendit" | "midtrans" | "tripay";
  createCheckout(input: { paymentId: string; invoiceNumber: string; amount: number; customer: { name: string; email: string } }): Promise<Checkout>;
  /** Verifikasi tanda tangan & ubah payload webhook menjadi hasil standar. Lempar error bila tanda tangan salah. */
  parseWebhook(req: Request): Promise<WebhookResult>;
}
import { dummyProvider } from "./dummy";
import { manualProvider } from "./manual";
import { xenditProvider } from "./xendit";
import { midtransProvider } from "./midtrans";
/** PAYMENT_PROVIDER = manual (gratis, default) | xendit | midtrans | dummy. Transfer manual selalu tersedia sebagai pilihan kedua. */
export function paymentProvider(name?: string): PaymentProvider {
  const p = name ?? process.env.PAYMENT_PROVIDER ?? "manual";
  if (p === "manual") return manualProvider;
  if (p === "dummy") return dummyProvider;
  if (p === "xendit") { if (!process.env.XENDIT_SECRET_KEY) throw new Error("XENDIT_SECRET_KEY belum diisi"); return xenditProvider; }
  if (p === "midtrans") { if (!process.env.MIDTRANS_SERVER_KEY) throw new Error("MIDTRANS_SERVER_KEY belum diisi"); return midtransProvider; }
  throw new Error(`Gateway "${p}" tidak dikenal`);
}
export const gatewayName = () => { const p = process.env.PAYMENT_PROVIDER ?? "manual"; return p === "xendit" || p === "midtrans" || p === "dummy" ? p : null; };
