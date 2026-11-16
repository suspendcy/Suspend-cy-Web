import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { GRADE_PRESETS } from "@/lib/video/grade";
/** PUT {preset?, exposure, contrast, saturation, temperature, tint, strength} — grading khusus klien di atas preset House Style (disimpan di brand kit). */
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  const b = await body<Record<string, unknown>>(req), n = (k: string, lo: number, hi: number) => (b[k] == null ? undefined : Math.max(lo, Math.min(hi, Math.round(Number(b[k]) || 0))));
  const g = { preset: GRADE_PRESETS.includes(String(b.preset)) ? String(b.preset) : undefined, exposure: n("exposure", -20, 20), contrast: n("contrast", -20, 20), saturation: n("saturation", -30, 15), temperature: n("temperature", -20, 20), tint: n("tint", -10, 10), strength: b.strength == null ? undefined : Math.max(0, Math.min(1, Number(b.strength) || 0)) };
  must(await supabaseAdmin().from("brand_profiles").update({ video_grade: JSON.parse(JSON.stringify(g)) }).eq("client_id", params.id));
  return { saved: true, grade: g };
});
