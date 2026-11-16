/** Validasi di sisi aplikasi (pesan ramah). Database tetap memvalidasi ulang di submit_registration(). */
export type Registration = {
  pic_name: string; brand: string; email: string; whatsapp: string; instagram?: string;
  business_type: string; services: string[]; intake_path: "offline" | "online" | "footage";
  pitch_date?: string; pitch_time?: string; city?: string; footage_links?: string[]; brief?: string; deadline?: string; agree: boolean;
};
export function validateRegistration(r: Partial<Registration>, step = 4): Record<string, string> {
  const e: Record<string, string> = {};
  if (step >= 1) {
    if (!r.pic_name || r.pic_name.trim().length < 2) e.pic_name = "Enter the PIC name (at least 2 characters).";
    if (!r.brand || r.brand.trim().length < 2) e.brand = "Enter your brand name.";
    if (!r.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) e.email = "Please enter a valid email. Final files are sent to this address.";
    if (!r.whatsapp || !/^(62|0)8\d{7,12}$/.test(r.whatsapp.replace(/\D/g, ""))) e.whatsapp = "Please enter a valid WhatsApp number, e.g. 0812xxxxxxx.";
    if (!r.business_type) e.business_type = "Select a business type.";
  }
  if (step >= 2 && (!r.services || !r.services.length)) e.services = "Select at least one package or individual service.";
  if (step >= 3) {
    if (!r.intake_path) e.intake_path = "Choose in-person pitching, online pitching, or send footage.";
    if (r.intake_path === "offline" && !(r.city && r.city.trim().length >= 3)) e.city = "Enter the city or meeting area.";
    if (r.intake_path === "footage") {
      const links = (r.footage_links ?? []).filter(Boolean);
      if (!links.length) e.footage_links = "Paste at least one file link (Google Drive, WeTransfer, etc.).";
      else if (links.some((l) => !/^https:\/\//.test(l))) e.footage_links = "Links must start with https://";
      if (!r.brief || r.brief.trim().length < 15) e.brief = "Briefly describe what needs to be done (at least 15 characters).";
    }
  }
  if (step >= 4 && !r.agree) e.agree = "Please tick the consent box so we can contact you.";
  return e;
}
const HEX = /^#[0-9A-Fa-f]{6}$/;
export type BrandKitInput = {
  logo_mode?: "file" | "text"; wordmark?: string; logo_asset_id?: string | null; icon_asset_id?: string | null;
  palette?: Record<string, string>; grading?: { preset?: string; warmth?: number; contrast?: number; saturation?: number };
  typography?: { preset?: string; heading?: string; body?: string; note?: string }; voice?: string; skipped?: string[];
};
export function cleanBrandKit(b: BrandKitInput): BrandKitInput {
  const out: BrandKitInput = {};
  if (b.logo_mode === "file" || b.logo_mode === "text") out.logo_mode = b.logo_mode;
  if (typeof b.wordmark === "string") out.wordmark = b.wordmark.slice(0, 60);
  if (b.logo_asset_id !== undefined) out.logo_asset_id = b.logo_asset_id;
  if (b.icon_asset_id !== undefined) out.icon_asset_id = b.icon_asset_id;
  if (b.palette) {
    out.palette = {};
    for (const k of ["primary", "secondary", "accent", "light", "dark"]) {
      const v = b.palette[k]; if (v === undefined || v === "") continue;
      if (!HEX.test(v)) throw Object.assign(new Error(`Warna ${k} harus format #RRGGBB`), { code: "22023" });
      out.palette[k] = v.toUpperCase();
    }
  }
  if (b.grading) {
    const clamp = (n: unknown) => Math.max(-100, Math.min(100, Math.round(Number(n) || 0)));
    out.grading = { preset: String(b.grading.preset ?? "natural").slice(0, 30), warmth: clamp(b.grading.warmth), contrast: clamp(b.grading.contrast), saturation: clamp(b.grading.saturation) };
  }
  if (b.typography) out.typography = { preset: b.typography.preset?.slice(0, 30), heading: b.typography.heading?.slice(0, 60), body: b.typography.body?.slice(0, 60), note: b.typography.note?.slice(0, 300) };
  if (typeof b.voice === "string") out.voice = b.voice.slice(0, 600);
  if (Array.isArray(b.skipped)) out.skipped = b.skipped.filter((x) => typeof x === "string").slice(0, 10);
  return out;
}
export const ASSET_KINDS_CLIENT = ["logo", "icon", "reference", "footage", "proof", "social"] as const;
export const MAX_UPLOAD_MB = 50;
