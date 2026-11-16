import "server-only";
/**
 * Pengiriman email — dipilih otomatis dari environment:
 *  1. SMTP (GRATIS): Gmail (app password) atau email hosting Hostinger → isi SMTP_HOST, SMTP_USER, SMTP_PASS
 *  2. Resend → isi RESEND_API_KEY
 *  3. Dummy  → tidak terkirim, isi email dicatat di log job (untuk uji)
 * Anti-dobel untuk SMTP ditangani di orchestrator (tabel sent_mails).
 */
export type Attachment = { filename: string; content: string; contentType: string };
export type Mail = { to: string; subject: string; text: string; idempotencyKey?: string; attachments?: Attachment[] };
export type MailResult = { provider: "smtp" | "resend" | "dummy"; id?: string; preview?: Mail };
export function mailProvider(): MailResult["provider"] {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  if (process.env.RESEND_API_KEY) return "resend";
  return "dummy";
}
const FROM = () => process.env.MAIL_FROM || `Suspend-cy <${process.env.SMTP_USER ?? "noreply@example.com"}>`;

let transport: { sendMail: (o: Record<string, unknown>) => Promise<{ messageId: string }> } | null = null;
async function smtp() {
  if (!transport) {
    const nodemailer = (await import("nodemailer")).default;
    const port = Number(process.env.SMTP_PORT ?? 465);
    transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  }
  return transport!;
}
export async function sendMail(m: Mail): Promise<MailResult> {
  const p = mailProvider();
  if (p === "dummy") return { provider: "dummy", preview: { ...m, attachments: m.attachments?.map((a) => ({ ...a, content: `(${a.content.length} karakter)` })) } };
  if (p === "smtp") {
    const t = await smtp();
    const r = await t.sendMail({ from: FROM(), to: m.to, subject: m.subject, text: m.text, attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })) });
    return { provider: "smtp", id: r.messageId };
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey } : {}) },
    body: JSON.stringify({ from: FROM(), to: [m.to], subject: m.subject, text: m.text, attachments: m.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })) })
  });
  const j = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!r.ok) throw new Error(`Resend ${r.status}: ${j.message ?? "gagal"}`);
  return { provider: "resend", id: j.id };
}
