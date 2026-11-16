import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { cleanRef } from "@/lib/house-style/refs";
/** PATCH/DELETE /api/house-refs/:id — owner mengubah tag, alasan, status unggulan, atau menghapus referensi. */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const rows = must(await supabaseServer().from("house_refs").update(cleanRef(await body<Record<string, unknown>>(req))).eq("id", params.id).select("id")) as unknown[];
  if (!rows.length) throw new HttpError(404, "Referensi tidak ditemukan");
  return { saved: true };
});
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const sb = supabaseServer();
  const gone = must(await sb.from("house_refs").delete().eq("id", params.id).select("storage_path")) as { storage_path: string | null }[];
  if (gone[0]?.storage_path) await sb.storage.from("assets").remove([gone[0].storage_path]);
  return { deleted: true };
});
