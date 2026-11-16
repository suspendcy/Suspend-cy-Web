import "server-only";
import type { DbLike } from "@/lib/orchestrator/types";
import { activeSpec } from "@/lib/agents/content";
import { renderDesign, framesFor, type DesignFormat, type Check } from "./render";
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
type Slot = { id: string; client_id: string; format: string; pillar: string | null; copy: { hook?: string; cta?: string; frames?: { h: string; sub: string }[] } | null; copy_version: number | null; copy_status: string; publish_at: string | null };

/** Foto asli klien (bukan logo/referensi luar): footage/desain/final berformat gambar, diputar per slot. */
async function clientPhotos(db: DbLike, clientId: string) {
  const rows = await q<{ id: string; mime: string | null; kind: string }[]>(db.from("assets").select("id,mime,kind").eq("client_id", clientId).in("kind", ["footage", "design", "final"]).order("created_at"));
  return rows.filter((a) => (a.mime ?? "").startsWith("image/")).map((a) => a.id);
}

/** Agent Desain untuk satu slot: semua frame (carousel) → versi baru berstatus review. */
export async function runDesign(db: DbLike, slotId: string, opts: { variant?: number; note?: string | null; by?: string | null } = {}) {
  const s = await q<Slot>(db.from("content_calendar").select("id,client_id,format,pillar,copy,copy_version,copy_status,publish_at").eq("id", slotId).single());
  if (s.format === "story") return { skipped: "Story tidak masuk grid feed — dibuat langsung oleh editor." };
  const sp = await activeSpec(db, s.client_id); if (!sp) throw new Error("Creative Spec belum ada");
  const [kit, client, photos, prev] = await Promise.all([
    q<{ logo_asset_id: string | null; wordmark: string | null } | null>(db.from("brand_profiles").select("logo_asset_id,wordmark").eq("client_id", s.client_id).maybeSingle()),
    q<{ instagram: string | null; name: string }>(db.from("clients").select("instagram,name").eq("id", s.client_id).single()),
    clientPhotos(db, s.client_id),
    q<{ version: number }[]>(db.from("designs").select("version").eq("slot_id", slotId).order("version", { ascending: false }).limit(1))
  ]);
  const version = (prev[0]?.version ?? 0) + 1, variant = opts.variant ?? version - 1;
  const order = await q<{ id: string }[]>(db.from("content_calendar").select("id").eq("client_id", s.client_id).neq("format", "story").order("publish_at"));
  const idx = Math.max(0, order.findIndex((o) => o.id === slotId));
  const fmt = (["feed", "carousel", "reels", "story", "ads"].includes(s.format) ? s.format : "feed") as DesignFormat;
  const total = framesFor(fmt, s.copy), rows = [], allChecks: Check[] = [];
  if (s.copy_status !== "approved") allChecks.push({ level: "warn", msg: "Copy slot ini belum disetujui — desain dibuat dari draf copy (boleh untuk pitching, tandai sebagai draf)." });
  for (let frame = 0; frame < total; frame++) {
    const photo = photos.length ? { id: photos[(idx + frame + variant) % photos.length] } : null;
    const o = renderDesign(sp.spec, { slotId, format: fmt, frame, total, variant, pillar: s.pillar, copy: s.copy, handle: client.instagram, photo, logo: kit?.logo_asset_id ? { id: kit.logo_asset_id } : null, wordmark: kit?.wordmark ?? null });
    const checks = frame === 0 ? [...allChecks, ...o.checks] : o.checks;
    rows.push({ client_id: s.client_id, slot_id: slotId, version, frame, template: o.template, composition: o.composition, width: o.width, height: o.height, svg: o.svg, props: { ...o.props, revision_note: opts.note ?? null }, checks, support: { ai: false, note: "Tanpa elemen dari image model" }, engine: "template", spec_version: sp.version, copy_version: s.copy_version, status: "review", created_by: opts.by ?? null });
  }
  await q(db.from("designs").insert(rows));
  return { version, frames: rows.length, template: rows[0].template, checks: rows[0].checks.length };
}

/** Untuk feed mockup pitching: render slot yang sudah punya copy (draf boleh) tapi belum punya desain, terdekat dulu. */
export async function runDesignBatch(db: DbLike, clientId: string, limit = 12) {
  const slots = await q<{ id: string; copy: unknown }[]>(db.from("content_calendar").select("id,copy").eq("client_id", clientId).neq("format", "story").order("publish_at").limit(30));
  const done = new Set((await q<{ slot_id: string }[]>(db.from("designs").select("slot_id").eq("client_id", clientId))).map((d) => d.slot_id));
  const todo = slots.filter((s) => s.copy && !done.has(s.id)).slice(0, limit); let n = 0;
  for (const s of todo) { const r = await runDesign(db, s.id); if (!("skipped" in r)) n++; }
  return { rendered: n, pending: slots.length - done.size - n };
}

/** Ganti href "asset:<id>" dengan URL bertanda tangan (10 menit). */
export async function resolveAssetHrefs(db: DbLike, svgs: string[], ttl = 600): Promise<string[]> {
  const ids = Array.from(new Set(svgs.flatMap((s) => Array.from(s.matchAll(/asset:([0-9a-f-]{36})/g), (m) => m[1]))));
  if (!ids.length) return svgs;
  const rows = await q<{ id: string; storage_path: string | null; url: string | null }[]>(db.from("assets").select("id,storage_path,url").in("id", ids));
  const map: Record<string, string> = {};
  for (const a of rows) {
    if (a.url) map[a.id] = a.url;
    else if (a.storage_path && db.storage) { const { data } = await db.storage.from("assets").createSignedUrl(a.storage_path, ttl); if (data) map[a.id] = data.signedUrl; }
  }
  const escAttr = (u: string) => u.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return svgs.map((s) => s.replace(/asset:([0-9a-f-]{36})/g, (_, id) => (map[id] ? escAttr(map[id]) : "data:,")));
}
