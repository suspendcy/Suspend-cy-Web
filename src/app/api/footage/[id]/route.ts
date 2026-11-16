import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** PATCH {role?, ord?, note?} · DELETE — lepas footage dari slot (berkas aslinya tetap di aset klien). */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ role?: string; ord?: number; note?: string }>(req), p: Record<string, unknown> = {};
  if (b.role) p.role = b.role === "b_roll" ? "b_roll" : "a_roll";
  if (b.ord != null) p.ord = Math.max(0, Math.round(Number(b.ord)));
  if (b.note != null) p.note = String(b.note).slice(0, 300);
  must(await supabaseServer().from("slot_footage").update(p).eq("id", params.id));
  return { saved: true };
});
export const DELETE = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); must(await supabaseServer().from("slot_footage").delete().eq("id", params.id)); return { deleted: true };
});
