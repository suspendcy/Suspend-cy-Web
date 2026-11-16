import type { Mail } from "@/lib/email";
export type Job = { id: string; type: string; client_id: string | null; payload: Record<string, unknown>; attempts: number; max_attempts: number; event_id: number | null };
/** Kemampuan yang diberikan ke setiap handler (memudahkan uji tanpa database sungguhan). */
export type Ctx = {
  db: DbLike;                                   // klien service role
  log: (msg: string, data?: unknown, level?: "info" | "warn" | "error") => Promise<void>;
  mail: (m: Mail) => Promise<unknown>;
  /** Siapkan pesan WhatsApp (antrean wa.me, gratis). Tim menekan "Kirim" di dashboard. */
  wa: (m: { clientId: string | null; to: string; body: string; purpose: string; key: string }) => Promise<{ queued: boolean; reason?: string }>;
  site: string;
};
export type DbLike = {
  from: (t: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  storage?: { from: (bucket: string) => { createSignedUrl: (path: string, sec: number, o?: { download?: boolean | string }) => Promise<{ data: { signedUrl: string } | null; error: unknown }> } };
};
export type Handler = (job: Job, ctx: Ctx) => Promise<unknown>;
