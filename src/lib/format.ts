export const rupiah = (n: number | null | undefined) => n == null ? "Hubungi kami" : "Rp" + Math.round(n).toLocaleString("id-ID");
export const tgl = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "–";
export const jam = (d: string | null | undefined) => d ? new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–";
/** 16 tahap alur kerja (0–15), dipakai portal & dashboard. */
export const STAGES = ["Lead masuk", "Discovery / pitching", "Proposal & penawaran", "Deal & DP", "Onboarding & brand kit", "Riset & strategi",
  "Konsep", "Kalender konten", "Produksi", "QC internal", "Review klien", "Revisi & final", "Invoice pelunasan", "Pembayaran", "Serah terima file", "Testimoni"];
/** Versi bahasa Inggris untuk halaman klien (portal, bayar, publik). Dashboard internal tetap memakai STAGES. */
export const STAGES_EN = ["New lead", "Discovery / pitching", "Proposal & quote", "Deal & down payment", "Onboarding & brand kit", "Research & strategy",
  "Concept", "Content calendar", "Production", "Internal QC", "Client review", "Revisions & final", "Final invoice", "Payment", "File handover", "Testimonial"];
export const tglEn = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "–";
export const jamEn = (d: string | null | undefined) => d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–";
export const STATUS_LABEL: Record<string, string> = { lead: "Calon klien", onboarding: "Onboarding", active: "Berjalan", paused: "Ditunda", done: "Selesai", churn: "Berhenti" };
export const TASK_LABEL: Record<string, string> = { todo: "Belum mulai", doing: "Dikerjakan", qc: "QC", client: "Menunggu klien", rev: "Revisi", done: "Selesai" };
