import "server-only";
import { createHash, randomInt } from "crypto";
import { sendMail } from "@/lib/email";
/**
 * Verifikasi pendaftaran. VERIFY_PROVIDER:
 *  • "email" (GRATIS, disarankan saat publik): kode dikirim ke email pendaftar lewat SMTP/Resend.
 *  • "dummy": kode ditampilkan di layar (hanya untuk uji, otomatis disembunyikan di production).
 * Kode disimpan ter-hash dan berlaku 10 menit.
 */
export const OTP_TTL_MIN = 10;
export function newOtp() { const code = String(randomInt(0, 1_000_000)).padStart(6, "0"); return { code, hash: hashOtp(code) }; }
export function hashOtp(code: string) { return createHash("sha256").update(`${code}:${process.env.PAYMENT_WEBHOOK_SECRET ?? "otp"}`).digest("hex"); }
export async function deliverOtp(to: { email: string; whatsapp: string; pic_name?: string }, code: string): Promise<{ provider: string; devCode?: string }> {
  const p = process.env.VERIFY_PROVIDER ?? "dummy";
  if (p === "dummy") return { provider: "dummy", devCode: code };
  if (p === "email") {
    await sendMail({ to: to.email, subject: `Your Suspend-cy verification code: ${code}`,
      text: `Hi${to.pic_name ? " " + to.pic_name : ""},\n\nYour registration verification code is: ${code}\n\nIt is valid for ${OTP_TTL_MIN} minutes. If you did not register, please ignore this email.\n\nSuspend-cy` });
    return { provider: "email" };
  }
  throw new Error(`Provider verifikasi "${p}" belum tersedia. Pakai "email" atau "dummy".`);
}
