import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** GET /api/clients/:id/meetings · POST (owner/tim) {starts_at, duration_min, mode, location?, meet_url?, title?} → kalender + email + WA otomatis. */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim", "klien"]);
  return { meetings: must(await supabaseServer().from("meetings").select("*").eq("client_id", params.id).order("starts_at")) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ starts_at: string; duration_min?: number; mode: "online" | "offline"; location?: string; meet_url?: string; title?: string }>(req);
  const start = new Date(b.starts_at);
  if (isNaN(+start)) throw new HttpError(400, "Tanggal & jam belum valid");
  if (+start < Date.now() - 5 * 60e3) throw new HttpError(400, "Jadwal tidak bisa di masa lalu");
  if (!["online", "offline"].includes(b.mode)) throw new HttpError(400, "Pilih online atau offline");
  if (b.mode === "offline" && !(b.location && b.location.trim().length >= 3)) throw new HttpError(400, "Tulis lokasi pertemuan");
  if (b.meet_url && !/^https:\/\//.test(b.meet_url)) throw new HttpError(400, "Tautan meeting harus diawali https://");
  const end = new Date(+start + Math.min(240, Math.max(15, Number(b.duration_min) || 45)) * 60e3);
  const row = must(await supabaseServer().from("meetings").insert({ client_id: params.id, title: (b.title || "Pitching").slice(0, 80), mode: b.mode, starts_at: start.toISOString(), ends_at: end.toISOString(), location: b.location?.slice(0, 200) ?? null, meet_url: b.meet_url || null }).select("id").single());
  await kickJobs();
  return row;
});
