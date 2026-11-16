import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** PATCH {featured} · DELETE — owner (tim hanya bisa menambah). */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]); const b = await body<{ featured: boolean }>(req);
  must(await supabaseServer().from("writing_samples").update({ featured: !!b.featured }).eq("id", params.id)); return { saved: true };
});
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]); must(await supabaseServer().from("writing_samples").delete().eq("id", params.id)); return { deleted: true };
});
