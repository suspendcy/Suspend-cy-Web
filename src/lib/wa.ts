/**
 * WhatsApp TANPA API berbayar: sistem menyusun pesan + tautan wa.me, tim menekan "Kirim" (membuka WhatsApp dengan teks siap kirim).
 * Resmi, gratis, dan nomor tidak berisiko diblokir. Nanti bisa diganti WA Cloud API cukup di file ini + handler.
 */
export function normalizeWa(n: string): string | null {
  const d = String(n ?? "").replace(/\D/g, "");
  const x = d.startsWith("62") ? d : d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("8") ? "62" + d : d;
  return /^62\d{8,13}$/.test(x) ? x : null;
}
export const waLink = (to: string, text: string) => `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
