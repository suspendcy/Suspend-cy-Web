import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET ?client= — antrean review copy (status review), urut tanggal tayang. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const c = new URL(req.url).searchParams.get("client");
  let q = supabaseServer().from("content_calendar").select("id,client_id,publish_at,format,pillar,theme,copy,copy_version,clients(name)").eq("copy_status", "review").order("publish_at").limit(100);
  if (c) q = q.eq("client_id", c);
  return { items: must(await q) };
});
