import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** DELETE /api/assets/:id — klien hanya bisa menghapus unggahannya sendiri (logo/ikon/referensi/footage). */
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "klien"]);
  const sb = supabaseServer();
  const gone = must(await sb.from("assets").delete().eq("id", params.id).select("storage_path")) as { storage_path: string | null }[];
  if (!gone.length) throw new HttpError(403, "File ini tidak bisa dihapus");
  if (gone[0].storage_path) await sb.storage.from("assets").remove([gone[0].storage_path]);
  return { deleted: true };
});
