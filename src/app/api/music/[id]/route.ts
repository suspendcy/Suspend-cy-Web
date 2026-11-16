import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** PATCH {active?, mood?, energy?, license?} · owner. Lagu tidak dihapus (video lama merujuknya); cukup dinonaktifkan. */
export const PATCH = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner"]);
  const b = await body<{ active?: boolean; mood?: string[]; energy?: string; license?: string }>(req), p: Record<string, unknown> = {};
  if (b.active != null) p.active = !!b.active;
  if (b.mood) p.mood = b.mood.map((m) => m.trim().toLowerCase()).filter(Boolean).slice(0, 8);
  if (b.energy && ["tenang", "sedang", "tinggi"].includes(b.energy)) p.energy = b.energy;
  if (b.license && b.license.trim().length >= 8) p.license = b.license.trim().slice(0, 300);
  must(await supabaseServer().from("music_tracks").update(p).eq("id", params.id));
  return { saved: true };
});
