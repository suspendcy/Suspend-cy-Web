import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { cleanProfile, diffPaths, applyOverrides } from "@/lib/agents/brand-profile";
import { kickJobs } from "@/lib/orchestrator/kick";
/**
 * PUT /api/clients/:id/brand-profile {profile, unlock?: string[], reviewed?: boolean}
 * Field yang berbeda dari hasil agent otomatis disimpan sebagai suntingan manual (dikunci dari agent).
 * "unlock" mengembalikan field ke hasil otomatis. Setelah simpan → Style Resolver menyusun ulang Creative Spec.
 */
export const PUT = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  const b = await body<{ profile: unknown; unlock?: string[]; reviewed?: boolean }>(req);
  const sb = supabaseServer();
  const cur = must(await sb.from("brand_intake").select("auto_profile,overrides").eq("client_id", params.id).maybeSingle()) as { auto_profile: unknown; overrides: Record<string, unknown> } | null;
  const auto = cleanProfile(cur?.auto_profile ?? {}), edited = cleanProfile(b.profile);
  const keep = Object.fromEntries(Object.entries(cur?.overrides ?? {}).filter(([k]) => !(b.unlock ?? []).includes(k)));
  const overrides = { ...keep, ...diffPaths(auto, edited) };
  for (const k of b.unlock ?? []) delete overrides[k];
  const profile = cleanProfile(applyOverrides(auto, overrides));
  must(await sb.rpc("save_brand_profile", { p_client: params.id, p_profile: profile, p_overrides: overrides, p_reviewed: b.reviewed !== false }));
  await kickJobs();
  return { saved: true, manual_fields: Object.keys(overrides) };
});
