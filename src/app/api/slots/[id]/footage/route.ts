import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
/** POST {asset_id, role} — tautkan footage (aset kind footage milik klien yang sama) ke slot. Edit otomatis berjalan 3 menit setelah unggahan terakhir. */
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); const cid = await slotClient(params.id);
  const b = await body<{ asset_id: string; role?: string; note?: string }>(req), sb = supabaseServer();
  const a = must(await sb.from("assets").select("id,client_id,kind,mime").eq("id", b.asset_id).single()) as { client_id: string; kind: string; mime: string | null };
  if (a.client_id !== cid || a.kind !== "footage") throw new HttpError(400, "File ini bukan footage klien ini");
  if (a.mime && !/^video\//.test(a.mime)) throw new HttpError(400, "Footage harus berupa video");
  const n = (must(await sb.from("slot_footage").select("id", { count: "exact" }).eq("slot_id", params.id)) as unknown[]).length;
  if (n >= 20) throw new HttpError(400, "Maksimal 20 footage per slot");
  const row = must(await sb.from("slot_footage").insert({ client_id: cid, slot_id: params.id, asset_id: b.asset_id, ord: n, role: b.role === "b_roll" ? "b_roll" : "a_roll", note: b.note?.slice(0, 300) ?? null }).select("id").single()) as { id: string };
  return { id: row.id };
});
