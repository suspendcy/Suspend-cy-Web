import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD&client= — slot konten + jadwal meeting untuk Kalender (owner, tim: klien yang ditugaskan). */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url).searchParams, from = u.get("from") ?? new Date().toISOString().slice(0, 8) + "01", to = u.get("to") ?? from.slice(0, 8) + "31", c = u.get("client"), sb = supabaseServer();
  let q = sb.from("content_calendar").select("id,client_id,publish_at,format,pillar,theme,title,status,copy_status,clients(name)").gte("publish_at", from).lte("publish_at", to + "T23:59:59+07:00").order("publish_at");
  if (c) q = q.eq("client_id", c);
  return { slots: must(await q) };
});
