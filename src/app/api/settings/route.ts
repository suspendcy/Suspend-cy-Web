import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** GET /api/settings · PUT {key:"payment", value:{qris_path, bank_text, note}} — pengaturan agensi (owner). */
export const GET = route(async () => {
  await apiRole(["owner"]);
  return { settings: must(await supabaseServer().from("app_settings").select("key,value,updated_at")) };
});
export const PUT = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ key: string; value: Record<string, unknown> }>(req);
  if (b.key !== "payment") throw new HttpError(400, "Pengaturan tidak dikenal");
  const v = b.value ?? {}, qp = v.qris_path;
  if (qp != null && !(typeof qp === "string" && /^agency\/qris\/[a-z0-9._-]+$/i.test(qp))) throw new HttpError(400, "Lokasi gambar QRIS tidak valid");
  const value = { qris_path: qp ?? null, bank_text: String(v.bank_text ?? "").slice(0, 500), note: String(v.note ?? "").slice(0, 300) };
  must(await supabaseServer().from("app_settings").upsert({ key: "payment", value, updated_at: new Date().toISOString() }));
  return { saved: true };
});
