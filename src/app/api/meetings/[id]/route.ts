import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
/** PATCH /api/meetings/:id — ubah jadwal {starts_at, duration_min} atau status {status:"done"|"cancelled"}. Kalender & email diperbarui otomatis. */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ starts_at?: string; duration_min?: number; status?: string }>(req);
  const patch: Record<string, unknown> = {};
  if (b.status) { if (!["done", "cancelled"].includes(b.status)) throw new HttpError(400, "Status tidak dikenal"); patch.status = b.status; }
  if (b.starts_at) {
    const s = new Date(b.starts_at); if (isNaN(+s) || +s < Date.now()) throw new HttpError(400, "Jadwal baru belum valid");
    patch.starts_at = s.toISOString(); patch.ends_at = new Date(+s + Math.min(240, Math.max(15, Number(b.duration_min) || 45)) * 60e3).toISOString();
  }
  const rows = must(await supabaseServer().from("meetings").update(patch).eq("id", params.id).eq("status", "scheduled").select("id")) as unknown[];
  if (!rows.length) throw new HttpError(400, "Jadwal ini sudah selesai atau dibatalkan");
  await kickJobs();
  return { saved: true };
});
