import "server-only";
import type { DbLike } from "@/lib/orchestrator/types";
import { DEFAULT_RULES, type Ref, type Rules } from "@/lib/house-style";
import { cleanProfile, emptyProfile } from "./brand-profile";
import { resolveSpec, type CreativeSpec, type Kit, type ClientRef } from "./style-resolver";
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

/** Kumpulkan semua bahan lalu susun Creative Spec (belum disimpan). */
export async function buildSpec(db: DbLike, clientId: string, opts: { overrides?: Record<string, unknown>; weight?: number } = {}) {
  const [client, house, intake, kit, assets, houseRefs, clientRefs, active] = await Promise.all([
    q<{ id: string; name: string; business_type: string | null; style_weight: number }>(db.from("clients").select("id,name,business_type,style_weight").eq("id", clientId).single()),
    q<{ id: string; version: number; rules: Rules; schema_version: number } | null>(db.from("house_style").select("id,version,rules,schema_version").is("client_id", null).eq("is_active", true).maybeSingle()),
    q<{ brand_profile: unknown; updated_at: string } | null>(db.from("brand_intake").select("brand_profile,updated_at").eq("client_id", clientId).maybeSingle()),
    q<Kit>(db.from("brand_profiles").select("logo_mode,logo_asset_id,wordmark,icon_asset_id,palette,grading,typography,voice,completeness").eq("client_id", clientId).maybeSingle()),
    q<{ label: string | null; url: string | null }[]>(db.from("assets").select("label,url").eq("client_id", clientId).eq("kind", "reference")),
    q<Ref[]>(db.from("house_refs").select("*").is("client_id", null).eq("featured", true).order("sort")),
    q<Ref[]>(db.from("house_refs").select("*").eq("client_id", clientId)),
    q<{ id: string; version: number; spec: CreativeSpec; overrides: Record<string, unknown> } | null>(db.from("creative_specs").select("id,version,spec,overrides").eq("client_id", clientId).eq("kind", "client").eq("is_active", true).maybeSingle())
  ]);
  const profile = intake ? cleanProfile(intake.brand_profile) : { ...emptyProfile(), brand: { name: client.name, business_type: client.business_type ?? "", line: "umum" as const, one_liner: "" } };
  const rules = house && house.schema_version >= 2 ? house.rules : DEFAULT_RULES;
  const refs: ClientRef[] = [...clientRefs.map((r) => ({ label: r.title, url: r.url, mood: r.mood, why: r.why })), ...assets.map((a) => ({ label: a.label, url: a.url }))];
  const overrides = opts.overrides ?? active?.overrides ?? {};
  const weight = opts.weight ?? client.style_weight ?? 70;
  const spec = resolveSpec({ clientId, clientName: client.name, house: rules, houseVersion: house?.version ?? null, profile, intakeAt: intake?.updated_at ?? null, kit, weightClient: weight, clientRefs: refs, houseRefs, overrides });
  return { spec, active, houseId: house?.id ?? null, weight, overrides };
}
const sameSpec = (a?: CreativeSpec | null, b?: CreativeSpec | null) => JSON.stringify({ ...a, meta: { ...a?.meta, resolved_at: 0 } }) === JSON.stringify({ ...b, meta: { ...b?.meta, resolved_at: 0 } });

/** Susun & simpan versi baru bila hasilnya berbeda dari versi aktif. */
export async function resolveAndSave(db: DbLike, clientId: string, opts: { overrides?: Record<string, unknown>; weight?: number; source?: "resolver" | "manual"; notes?: string } = {}) {
  const { spec, active, houseId, weight, overrides } = await buildSpec(db, clientId, opts);
  if (active && sameSpec(active.spec, spec) && JSON.stringify(active.overrides ?? {}) === JSON.stringify(overrides)) return { changed: false, version: active.version };
  const row = await q<{ id: string; version: number }>(db.from("creative_specs").insert({ client_id: clientId, kind: "client", version: 0, spec, overrides, weight_client: weight, source: opts.source ?? "resolver",
    house_style_id: houseId, notes: (opts.notes ?? (active ? "Disusun ulang otomatis" : "Creative Spec pertama")).slice(0, 300), status: "ready" }).select("id,version").single());
  return { changed: true, version: row.version, id: row.id };
}
