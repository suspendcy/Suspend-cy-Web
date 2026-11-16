import type { PaymentProvider } from "./provider";
/**
 * Pembayaran MANUAL (GRATIS, tanpa gateway): klien scan QRIS statis / transfer, unggah bukti, owner menekan "Tandai lunas".
 * QRIS & info rekening diatur owner di Dashboard → Pengaturan → Pembayaran. Tidak ada webhook.
 */
export const manualProvider: PaymentProvider = {
  name: "manual",
  async createCheckout({ paymentId }) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    return { providerRef: `MANUAL-${paymentId}`, checkoutUrl: `${site}/bayar/${paymentId}`, expiresAt: new Date(Date.now() + 14 * 864e5).toISOString() };
  },
  async parseWebhook() { throw Object.assign(new Error("Pembayaran manual tidak memakai webhook"), { status: 404 }); }
};
