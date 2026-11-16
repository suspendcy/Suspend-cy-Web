import "server-only";
import type { DbLike } from "@/lib/orchestrator/types";
import { cleanProfile, applyOverrides, PROFILE_FIELDS, type BrandProfile } from "./brand-profile";
import { rulesProfile, type Inputs } from "./intake-rules";
export { rulesProfile };
import { aiEnabled, callLlmJson } from "./llm";
/**
 * AGENT INTAKE — form pendaftaran + brand kit + Instagram (Graph API atau screenshot) → brand_profile JSON.
 * Langkah: kumpulkan input → engine rules (selalu, gratis) → engine AI (bila aktif) memperkaya → gabung dengan suntingan manual.
 */
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

export async function gatherInputs(db: DbLike, clientId: string): Promise<Inputs> {
  const client = await q<Inputs["client"]>(db.from("clients").select("id,name,business_type,instagram,intake_path").eq("id", clientId).single());
  const [reg, kit, svcs, assets, ig] = await Promise.all([
    q<{ payload: Record<string, unknown> } | null>(db.from("registrations").select("payload").eq("client_id", clientId).order("created_at", { ascending: false }).limit(1).maybeSingle()),
    q<Inputs["kit"]>(db.from("brand_profiles").select("palette,grading,typography,voice,wordmark").eq("client_id", clientId).maybeSingle()),
    q<{ services: { name: string } | { name: string }[] | null }[]>(db.from("client_services").select("services(name)").eq("client_id", clientId)),
    q<{ id: string; kind: string; label: string | null; url: string | null; storage_path: string | null }[]>(db.from("assets").select("id,kind,label,url,storage_path").eq("client_id", clientId).in("kind", ["reference", "social"])),
    q<Inputs["ig"]>(db.from("ig_snapshots").select("source,profile,media,fetched_at").eq("client_id", clientId).order("fetched_at", { ascending: false }).limit(1).maybeSingle())
  ]);
  const shots: Inputs["screenshots"] = [];
  for (const a of assets.filter((x) => x.kind === "social").slice(0, 6)) {
    if (a.url) shots.push({ id: a.id, url: a.url });
    else if (a.storage_path && (db as unknown as { storage?: { from: (b: string) => { createSignedUrl: (p: string, s: number) => Promise<{ data: { signedUrl: string } | null }> } } }).storage) {
      const { data } = await (db as unknown as { storage: { from: (b: string) => { createSignedUrl: (p: string, s: number) => Promise<{ data: { signedUrl: string } | null }> } } }).storage.from("assets").createSignedUrl(a.storage_path, 900);
      if (data) shots.push({ id: a.id, url: data.signedUrl });
    }
  }
  return { client, form: reg?.payload ?? null, kit, services: svcs.map((x) => (Array.isArray(x.services) ? x.services[0] : x.services)?.name).filter(Boolean) as string[],
    refs: assets.filter((x) => x.kind === "reference").map((x) => ({ label: x.label, url: x.url })), screenshots: shots, ig };
}

const SYSTEM = `Kamu agent Intake di agensi kreatif Suspend-cy. Tugasmu menyusun brand_profile dari data klien.
Aturan: tulis dalam Bahasa Indonesia natural; JANGAN mengarang angka, harga, kompetitor, atau klaim yang tidak ada di data — kosongkan dan masukkan nama field ke "needs_review".
Klaim yang boleh hanya yang ada buktinya di data klien. Kompetitor hanya bila disebut klien/terlihat jelas. Kembalikan HANYA satu objek JSON.`;
export async function aiProfile(db: DbLike, i: Inputs, base: BrandProfile, jobId?: string) {
  const fields = PROFILE_FIELDS.map((f) => f.path).join(", ");
  const prompt = `DATA KLIEN\n${JSON.stringify({ klien: i.client, form: i.form, layanan: i.services, brand_kit: i.kit, referensi: i.refs.slice(0, 10), instagram: i.ig ? { profil: i.ig.profile, postingan: (i.ig.media ?? []).slice(0, 20).map((m) => ({ caption: (m.caption ?? "").slice(0, 300), tipe: m.media_type, suka: m.like_count, komentar: m.comments_count })) } : null }, null, 1)}
${i.screenshots.length ? `\nTerlampir ${i.screenshots.length} screenshot media sosial klien: baca bio, jenis konten, nada caption, dan produk yang terlihat.` : ""}
DRAF DARI ATURAN (perbaiki & lengkapi, jangan dibuang tanpa alasan):\n${JSON.stringify(base)}
Kembalikan JSON: {"profile": <objek dengan bentuk yang sama seperti draf>, "needs_review": [path field yang masih tebakan/kosong; pilih dari: ${fields}]}`;
  const { data, runId } = await callLlmJson<{ profile: unknown; needs_review?: string[] }>(db, { purpose: "intake", clientId: i.client.id, jobId, system: SYSTEM, prompt, images: i.screenshots.map((s) => ({ url: s.url })) });
  return { profile: cleanProfile({ ...base, ...(data.profile as object), brand: { ...base.brand, ...((data.profile as { brand?: object })?.brand ?? {}), name: base.brand.name } }), needs: (data.needs_review ?? []).filter((x) => PROFILE_FIELDS.some((f) => f.path === x)), runId };
}

/** Jalankan Intake lengkap & simpan ke brand_intake (field di overrides tidak disentuh). */
export async function runIntake(db: DbLike, clientId: string, jobId?: string) {
  const inputs = await gatherInputs(db, clientId);
  let { profile, needs } = rulesProfile(inputs); let engine: "rules" | "ai" = "rules"; let runId: string | null = null;
  const sources = ["form", inputs.kit ? "brand_kit" : null, inputs.ig ? `instagram:${inputs.ig.source}` : null, inputs.screenshots.length ? "screenshot" : null].filter(Boolean) as string[];
  if (aiEnabled()) { const r = await aiProfile(db, inputs, profile, jobId); profile = r.profile; needs = r.needs; engine = "ai"; runId = r.runId; sources.push("ai"); }
  const cur = await q<{ overrides: Record<string, unknown>; run_count: number } | null>(db.from("brand_intake").select("overrides,run_count").eq("client_id", clientId).maybeSingle());
  const overrides = cur?.overrides ?? {};
  const merged = cleanProfile(applyOverrides(profile, overrides));
  const needsLeft = needs.filter((n) => !Object.keys(overrides).some((o) => n === o || n.startsWith(o + ".") || o.startsWith(n + ".")));
  await q(db.from("brand_intake").upsert({ client_id: clientId, brand_profile: merged, auto_profile: profile, overrides, sources, engine, status: "draft", needs_review: needsLeft, run_count: (cur?.run_count ?? 0) + 1, updated_at: new Date().toISOString() }));
  return { engine, runId, needs_review: needsLeft, sources };
}
