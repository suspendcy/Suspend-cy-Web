import "server-only";
import { createHash, randomBytes } from "crypto";
import type { DbLike } from "@/lib/orchestrator/types";
import type { CreativeSpec } from "@/lib/agents/style-resolver";
import type { StrategyPlan } from "@/lib/agents/strategy";
import { resolveAssetHrefs } from "@/lib/design/agent";
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

export const newToken = () => randomBytes(24).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export type Readiness = { ready: boolean; waived: boolean; feed: { required: boolean; needed: number; designed: number; approved: number }; mockup3d: { required: boolean; done: number; total: number }; strategy: boolean };
export type PlanTile = { slot_id: string; date: string | null; format: string; pillar: string | null; status: string; svg: string; frames: number; checks: { level: string; msg: string }[] };
export type Deck = {
  client: { id: string; name: string; handle: string | null; business_type: string | null };
  brand: { one_liner: string; palette: Record<string, string>; fonts: string[]; logo_url: string | null; wordmark: string | null; tone: string; address: string; audience: string; pains: string[]; pillars: { name: string; goal: string }[]; mood: string[]; grading: string };
  strategy: { period: string; pillars: StrategyPlan["pillars"]; weeks: StrategyPlan["weeks"]; frequency: StrategyPlan["frequency"]; posting: StrategyPlan["posting"] } | null;
  now: { source: "instagram" | "screenshot" | null; tiles: string[]; followers: number | null };
  plan: PlanTile[];
  mockups: { id: string; obj: string; color: string; status: string; design_url: string | null }[];
  packages: { name: string; billing: string; unit: string | null; qty: number; price: number | null }[];
  meeting: { starts_at: string; mode: string; meet_url: string | null; location: string | null } | null;
  readiness: Readiness; generated_at: string;
};

/** Satu paket data untuk mode presentasi (owner/tim) dan tautan klien. Dibaca dengan klien service role setelah akses dicek. */
export async function buildDeck(db: DbLike, clientId: string, opts: { forClient?: boolean } = {}): Promise<Deck> {
  const [c, spec, kit, strat, snap, shots, designs, slots, mocks, svcs, meet, rd] = await Promise.all([
    q<{ id: string; name: string; instagram: string | null; business_type: string | null }>(db.from("clients").select("id,name,instagram,business_type").eq("id", clientId).single()),
    q<{ spec: CreativeSpec } | null>(db.from("creative_specs").select("spec").eq("client_id", clientId).eq("kind", "client").eq("is_active", true).maybeSingle()),
    q<{ logo_asset_id: string | null; wordmark: string | null } | null>(db.from("brand_profiles").select("logo_asset_id,wordmark").eq("client_id", clientId).maybeSingle()),
    q<{ period: string; plan: StrategyPlan }[]>(db.from("strategies").select("period,plan").eq("client_id", clientId).order("period", { ascending: false }).limit(1)),
    q<{ media: { media_url?: string; thumbnail_url?: string; media_type?: string }[]; profile: { followers_count?: number } }[]>(db.from("ig_snapshots").select("media,profile").eq("client_id", clientId).order("fetched_at", { ascending: false }).limit(1)),
    q<{ id: string }[]>(db.from("assets").select("id").eq("client_id", clientId).eq("kind", "social").order("created_at", { ascending: false }).limit(12)),
    q<{ slot_id: string; frame: number; svg: string; status: string; checks: { level: string; msg: string }[] }[]>(db.from("designs_latest").select("slot_id,frame,svg,status,checks").eq("client_id", clientId).in("status", opts.forClient ? ["review", "approved"] : ["draft", "review", "changes", "approved"])),
    q<{ id: string; publish_at: string | null; format: string; pillar: string | null }[]>(db.from("content_calendar").select("id,publish_at,format,pillar").eq("client_id", clientId).neq("format", "story").order("publish_at", { ascending: false }).limit(30)),
    q<{ id: string; obj: string; color: string; status: string; design_asset_id: string | null }[]>(db.from("mockup_items").select("id,obj,color,status,design_asset_id").eq("client_id", clientId).order("created_at")),
    q<{ qty: number; price: number | null; services: { name: string; billing: string; unit: string | null; price?: number | null } | null }[]>(db.from("client_services").select("qty,price,services(name,billing,unit)").eq("client_id", clientId)),
    q<{ starts_at: string; mode: string; meet_url: string | null; location: string | null }[]>(db.from("meetings").select("starts_at,mode,meet_url,location").eq("client_id", clientId).eq("status", "scheduled").order("starts_at").limit(1)),
    q<Readiness>(db.rpc("pitch_readiness", { p_client: clientId }))
  ]);
  const S = spec?.spec, L = S?.locked_brand;
  // feed rencana: urut seperti grid profil (terbaru di kiri atas)
  const byslot = new Map<string, { svg: string; status: string; frames: number; checks: PlanTile["checks"] }>();
  for (const d of designs) { const cur = byslot.get(d.slot_id); if (d.frame === 0) byslot.set(d.slot_id, { svg: d.svg, status: d.status, frames: (cur?.frames ?? 0) + 1, checks: d.checks ?? [] }); else if (cur) cur.frames++; else byslot.set(d.slot_id, { svg: "", status: d.status, frames: 1, checks: [] }); }
  const planRaw = slots.filter((s) => byslot.get(s.id)?.svg).map((s) => ({ slot_id: s.id, date: s.publish_at, format: s.format, pillar: s.pillar, ...byslot.get(s.id)! }));
  const resolved = await resolveAssetHrefs(db, planRaw.map((p) => p.svg), 3600);
  const plan: PlanTile[] = planRaw.map((p, i) => ({ ...p, svg: resolved[i] }));
  const sign = async (ids: (string | null)[]) => { const svg = await resolveAssetHrefs(db, ids.map((id) => (id ? `asset:${id}` : "")), 3600); return svg.map((x) => (x && x !== "data:," ? x.replace(/&amp;/g, "&") : null)); };
  const [logoUrl] = await sign([kit?.logo_asset_id ?? null]);
  const shotUrls = await sign(shots.map((s) => s.id));
  const designUrls = await sign(mocks.map((m) => m.design_asset_id));
  const media = snap[0]?.media ?? [];
  const igTiles = media.map((m) => m.thumbnail_url || m.media_url || "").filter(Boolean).slice(0, 12);
  return {
    client: { id: c.id, name: c.name, handle: c.instagram, business_type: c.business_type },
    brand: {
      one_liner: "", palette: L?.palette ?? {}, fonts: [L?.fonts.heading || L?.fonts.preset || "", L?.fonts.body || ""].filter(Boolean), logo_url: logoUrl, wordmark: kit?.wordmark ?? L?.logo.wordmark ?? null,
      tone: L?.tone.summary ?? "", address: L?.tone.address ?? "", audience: L?.audience.primary ?? "", pains: L?.audience.pains ?? [], pillars: (L?.pillars ?? []).map((p) => ({ name: p.name, goal: p.goal })),
      mood: S?.reference_direction.mood ?? [], grading: S?.signature_applied.finishing.grading_preset ?? ""
    },
    strategy: strat[0] ? { period: strat[0].period, pillars: strat[0].plan.pillars, weeks: strat[0].plan.weeks, frequency: strat[0].plan.frequency, posting: strat[0].plan.posting } : null,
    now: igTiles.length ? { source: "instagram", tiles: igTiles, followers: snap[0]?.profile?.followers_count ?? null } : { source: shotUrls.some(Boolean) ? "screenshot" : null, tiles: shotUrls.filter(Boolean) as string[], followers: null },
    plan: plan.slice(0, 12),
    mockups: mocks.filter((m) => !opts.forClient || m.status !== "requested").map((m, i) => ({ id: m.id, obj: m.obj, color: m.color, status: m.status, design_url: designUrls[i] })),
    packages: svcs.map((s) => ({ name: s.services?.name ?? "Service", billing: s.services?.billing ?? "", unit: s.services?.unit ?? null, qty: s.qty, price: s.price })),
    meeting: meet[0] ?? null, readiness: rd, generated_at: new Date().toISOString()
  };
}
