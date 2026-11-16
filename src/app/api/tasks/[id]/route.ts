import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { kickJobs } from "@/lib/orchestrator/kick";
const TEAM_MOVES: Record<string, string[]> = { todo: ["doing"], doing: ["qc"], rev: ["doing", "qc"] };
/** PATCH /api/tasks/:id — owner: semua field; tim: hanya status sesuai alur (todo→doing→qc, rev→doing/qc). Selesai → event task.done & stage.completed. */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim"]);
  const b = await body<{ status?: string; assignee?: string | null; due?: string | null; title?: string; brief?: string }>(req);
  const sb = supabaseServer();
  if (me.role === "tim") {
    const t = must(await sb.from("tasks").select("status").eq("id", params.id).maybeSingle()) as { status: string } | null;
    if (!t) throw new HttpError(404, "Tugas tidak ditemukan");
    if (!b.status || !(TEAM_MOVES[t.status] ?? []).includes(b.status)) throw new HttpError(403, "Perpindahan status ini dilakukan owner");
    must(await sb.from("tasks").update({ status: b.status }).eq("id", params.id));
  } else {
    const allow = ["status", "assignee", "due", "title", "brief"];
    must(await sb.from("tasks").update(Object.fromEntries(Object.entries(b).filter(([k]) => allow.includes(k)))).eq("id", params.id));
  }
  if (b.status === "done") await kickJobs();
  return { saved: true };
});
