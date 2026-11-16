import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** POST {period} — owner menandai periode selesai untuk proyek tanpa jadwal tayang (desain/branding saja). Testimoni yang diizinkan ikut tampil. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ period: string }>(req);
  must(await supabaseServer().rpc("owner_complete_period", { p_client: params.id, p_period: b.period }));
  return { done: true };
});
