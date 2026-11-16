import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { newOtp, hashOtp, deliverOtp, OTP_TTL_MIN } from "@/lib/verify/otp";
/**
 * Verifikasi pendaftaran (KERANGKA, provider dummy).
 * POST {action:"send", ref}            → kirim kode (dummy: kode dikembalikan untuk uji)
 * POST {action:"confirm", ref, code}   → status registrations → verified (memicu event registration.verified)
 * `ref` wajib cocok dengan id supaya orang lain tidak bisa menebak id.
 */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  const b = await body<{ action: "send" | "confirm"; ref: string; code?: string }>(req);
  const db = supabaseAdmin();
  const reg = must(await db.from("registrations").select("id,ref,payload,status,verify_hash,verify_until").eq("id", params.id).eq("ref", b.ref ?? "").maybeSingle()) as
    { id: string; ref: string; payload: { email: string; whatsapp: string; pic_name?: string }; status: string; verify_hash: string | null; verify_until: string | null } | null;
  if (!reg) throw new HttpError(404, "Registration not found");
  if (reg.status !== "submitted") return { status: reg.status, message: "This registration is already verified" };
  if (b.action === "send") {
    const { code, hash } = newOtp();
    must(await db.from("registrations").update({ verify_hash: hash, verify_until: new Date(Date.now() + OTP_TTL_MIN * 60e3).toISOString() }).eq("id", reg.id));
    const d = await deliverOtp(reg.payload, code);
    return { sent: true, provider: d.provider, ...(d.devCode && process.env.NODE_ENV !== "production" ? { devCode: d.devCode } : {}), message: d.provider === "dummy" ? "Test mode: the code is shown on screen and not emailed." : "We have sent the code to your email. Please also check your spam folder." };
  }
  if (!reg.verify_hash || !reg.verify_until || new Date(reg.verify_until) < new Date()) throw new HttpError(400, "This code has expired. Please request a new one.");
  if (hashOtp(String(b.code ?? "")) !== reg.verify_hash) throw new HttpError(400, "That code does not match. Please check and try again.");
  must(await db.from("registrations").update({ status: "verified", verified_at: new Date().toISOString(), verify_hash: null }).eq("id", reg.id));
  return { status: "verified" };
});
