import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
/** GET /api/services — katalog paket & layanan satuan (publik). */
export const GET = route(async () => {
  const sb = supabaseServer();
  return { services: must(await sb.from("services").select("id,kind,name,category,description,includes,price,unit,billing,rev_limit").eq("visible", true).order("sort")) };
});
