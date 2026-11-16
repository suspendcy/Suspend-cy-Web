import type { Rules, Ref } from "@/lib/house-style";
import { applyOverrides, type BrandProfile, type Line } from "./brand-profile";
/**
 * STYLE RESOLVER — House Style + brand_profile + brand kit + referensi klien → Creative Spec per klien.
 * Deterministik (tanpa AI): hasil sama untuk input sama, mudah diaudit dan diedit manual.
 *
 * ATURAN PENGGABUNGAN
 *  • Klien menang   : logo, palet, font brand, larangan, tone, produk & klaim  → locked_brand
 *  • Suspend-cy menang: grid, hierarki, spacing/whitespace, ritme video, gaya caption/motion, finishing → signature_applied
 *  • Referensi klien = arah mood, bukan untuk ditiru persis → reference_direction
 *  • Bobot default 70% klien : 30% signature (per klien 50–90). Bobot mengatur seberapa banyak signature OPSIONAL
 *    (komposisi khas, gaya transisi, kekuatan grading, motion) yang dipakai. Aturan struktur Suspend-cy selalu berlaku.
 * Agent hilir (copywriter, desainer, videographer/editor) HANYA membaca Creative Spec.
 */
export type Kit = { logo_mode?: string; logo_asset_id?: string | null; wordmark?: string | null; icon_asset_id?: string | null; palette?: Record<string, string>; grading?: { preset?: string; warmth?: number; contrast?: number; saturation?: number }; typography?: { preset?: string; heading?: string; body?: string; note?: string }; voice?: string | null; completeness?: number } | null;
export type ClientRef = { label: string | null; url: string | null; mood?: string[]; why?: string };
export type CreativeSpec = {
  schema: 1;
  client: { id: string; name: string; line: Line };
  weight: { client: number; suspendcy: number; intensity: string; note: string };
  locked_brand: {
    logo: { mode: string; asset_id: string | null; wordmark: string | null; icon_asset_id: string | null; rule: string };
    palette: Record<string, string> | null; palette_rule: string;
    fonts: { preset: string | null; heading: string | null; body: string | null; note: string | null };
    tone: BrandProfile["tone"]; audience: BrandProfile["audience"]; pillars: BrandProfile["pillars"];
    products: BrandProfile["products"]; claims: { allowed: string[]; forbidden: string[] }; prohibitions: string[];
    keywords: string[]; hashtags: string[]; differentiate_from: { name: string; note: string }[];
  };
  signature_applied: {
    always: { grid: Rules["design"]["grid"]; safe_zones: Rules["design"]["safe_zones"]; type_scale: Rules["design"]["type_scale"]; whitespace: string; whitespace_min_pct: number; identity_rule: string; do: string[]; dont: string[] };
    compositions: Rules["design"]["compositions"];
    video: { hook: Rules["video"]["hook"]; duration: { ideal: string; max: string }; pacing: Rules["video"]["pacing"][number] & { note: string }; captions: string[]; motion: string[]; transitions: string[]; closing: Rules["video"]["closing"]; audio: string[] };
    finishing: { grading_preset: string; grading_source: "brand_kit" | "lini"; grading_strength: string; rules: string[] };
    copy: { principles: string[]; avoid_words: string[]; avoid_patterns: string[]; caption_structure: string[] };
  };
  reference_direction: { rule: string; mood: string[]; client_refs: { label: string; url: string | null; take: string }[]; house_refs: { title: string; roles: string[]; take: string }[] };
  quality_checklist: { group: string; items: string[] }[];
  missing_inputs: string[];
  meta: { house_style_version: number | null; intake_updated_at: string | null; resolved_at: string; manual_fields: string[] };
};

const PACE: Record<Line, string> = { fnb: "Tinggi", fashion_beauty: "Tinggi", retail: "Sedang", decor: "Sedang", academic: "Tenang", umum: "Sedang" };
const GRADE: Record<Line, string> = { fnb: "Warm Lifestyle", fashion_beauty: "Soft Pastel", retail: "Bright Retail", decor: "Tema Decor", academic: "Documentary Neutral", umum: "Natural Clean (default)" };
const KIT_GRADE: Record<string, string> = { natural: "Natural Clean (default)", warm: "Warm Lifestyle", cool: "Natural Clean (default) · sejuk", moody: "Moody Editorial", bright: "Bright Retail", film: "Moody Editorial · film" };
const COMPO: Record<Line, string[]> = { fnb: ["Satu objek, satu panggung", "Teks di balik subjek"], fashion_beauty: ["Satu objek, satu panggung", "Editorial majalah"], decor: ["Editorial majalah", "Scrapbook beranotasi"],
  retail: ["Promo hierarki jelas", "Teks di balik subjek"], academic: ["Teks di balik subjek", "Scrapbook beranotasi"], umum: ["Teks di balik subjek", "Satu objek, satu panggung"] };

export function intensityOf(sig: number) { return sig >= 45 ? "dominan" : sig >= 35 ? "kuat" : sig >= 25 ? "seimbang" : "ringan"; }

export function resolveSpec(a: {
  clientId: string; clientName: string; house: Rules; houseVersion: number | null; profile: BrandProfile; intakeAt: string | null; kit: Kit;
  weightClient: number; clientRefs: ClientRef[]; houseRefs: Ref[]; overrides?: Record<string, unknown>;
}): CreativeSpec {
  const w = Math.min(90, Math.max(50, Math.round(a.weightClient || 70))), sig = 100 - w, inten = intensityOf(sig);
  const p = a.profile, line = p.brand.line, H = a.house, kit = a.kit ?? {};
  const missing: string[] = [];
  const pal = kit.palette && Object.keys(kit.palette).length ? kit.palette : null;
  if (!pal) missing.push("Palet warna klien belum diisi — pakai netral (hitam/putih/abu), JANGAN palet Suspend-cy");
  if (!(kit.logo_asset_id || kit.wordmark)) missing.push("Logo klien belum ada — minta file logo atau tetapkan logo teks");
  if (!kit.typography?.preset) missing.push("Font brand belum dipilih — pakai sans netral yang mudah dibaca");
  if (!p.products.length) missing.push("Produk/layanan belum dicatat di brand profile");
  // signature opsional berdasarkan bobot
  const nCompo = sig >= 35 ? 3 : sig >= 25 ? 2 : 1, nTrans = sig >= 35 ? 3 : 2;
  const compoNames = [...COMPO[line], ...H.design.compositions.map((c) => c.name)].filter((v, i, x) => x.indexOf(v) === i).slice(0, nCompo);
  const compositions = compoNames.map((n) => H.design.compositions.find((c) => c.name === n)).filter(Boolean) as Rules["design"]["compositions"];
  const pace = H.video.pacing.find((x) => x.energy === PACE[line]) ?? H.video.pacing[0];
  const dur = H.video.duration.find((d) => (line === "academic" ? /pendidikan|dokumenter/i.test(d.type) : /reels|tiktok/i.test(d.type))) ?? H.video.duration[0];
  const kitGrade = kit.grading?.preset ? KIT_GRADE[kit.grading.preset] ?? kit.grading.preset : null;
  const wsMin = 25 + Math.round(sig / 3); // 30% bobot → 35% ruang kosong minimal; 10% → 28%; 50% → 42%
  const refsLine = a.houseRefs.filter((r) => r.featured && (r.line === line || r.line === "umum")).slice(0, sig >= 30 ? 4 : 3);
  const mood = [...new Set([...a.clientRefs.flatMap((r) => r.mood ?? []), ...refsLine.flatMap((r) => r.mood)])].slice(0, 8);
  const spec: CreativeSpec = {
    schema: 1,
    client: { id: a.clientId, name: a.clientName, line },
    weight: { client: w, suspendcy: sig, intensity: inten, note: `${w}% identitas ${a.clientName} : ${sig}% signature Suspend-cy (${inten}). Aturan struktur Suspend-cy (grid, safe zone, hierarki, ritme) selalu berlaku; bobot mengatur komposisi khas, transisi, kekuatan grading, dan motion.` },
    locked_brand: {
      logo: { mode: kit.logo_mode ?? (kit.wordmark ? "text" : "file"), asset_id: kit.logo_asset_id ?? null, wordmark: kit.wordmark ?? null, icon_asset_id: kit.icon_asset_id ?? null,
        rule: "Logo klien wajib di setiap desain (dalam safe zone, lebar 6–10% kanvas) dan sebagai closing logo di setiap video. Jangan diubah warna/bentuknya." },
      palette: pal, palette_rule: pal ? "Hanya warna ini (plus putih/hitam netral). Palet Suspend-cy tidak dipakai di konten klien." : "Belum ada palet: pakai netral sampai klien mengisi brand kit.",
      fonts: { preset: kit.typography?.preset ?? null, heading: kit.typography?.heading ?? null, body: kit.typography?.body ?? null, note: kit.typography?.note ?? null },
      tone: p.tone, audience: p.audience, pillars: p.pillars, products: p.products,
      claims: { allowed: p.claims_allowed, forbidden: p.claims_forbidden }, prohibitions: p.prohibitions, keywords: p.keywords, hashtags: p.hashtags,
      differentiate_from: p.competitors.map((c) => ({ name: c.name, note: c.note || "Bedakan; jangan meniru atau menyebut negatif" }))
    },
    signature_applied: {
      always: { grid: H.design.grid, safe_zones: H.design.safe_zones, type_scale: H.design.type_scale, whitespace: H.design.whitespace, whitespace_min_pct: wsMin, identity_rule: H.design.identity_rule, do: H.design.do, dont: H.design.dont },
      compositions,
      video: { hook: H.video.hook, duration: { ideal: dur.ideal, max: dur.max }, pacing: { ...pace, note: `Tempo ${pace.energy.toLowerCase()} untuk lini ${line}. Maks 6 detik tanpa perubahan visual${line === "academic" ? " (kecuali dokumenter)" : ""}.` },
        captions: H.video.captions, motion: sig >= 25 ? H.video.motion : H.video.motion.slice(0, 3), transitions: H.video.transitions.slice(0, nTrans), closing: H.video.closing, audio: H.video.audio },
      finishing: { grading_preset: kitGrade ?? GRADE[line], grading_source: kitGrade ? "brand_kit" : "lini", grading_strength: sig >= 35 ? "penuh" : sig >= 25 ? "sedang" : "halus (50–70% kekuatan preset)", rules: H.video.grading_rules },
      copy: { principles: H.copy.principles, avoid_words: H.copy.avoid_words, avoid_patterns: H.copy.avoid_patterns, caption_structure: H.copy.caption_structure }
    },
    reference_direction: {
      rule: "Referensi adalah arah mood, ritme, dan rasa — BUKAN untuk ditiru persis. Jangan menyalin komposisi, teks, musik, atau urutan shot. Ambil satu prinsip per referensi lalu terjemahkan ke identitas klien.",
      mood,
      client_refs: a.clientRefs.slice(0, 10).map((r) => ({ label: r.label || "Referensi klien", url: r.url, take: r.why || "Arah mood dari klien — tangkap rasanya, bukan bentuknya" })),
      house_refs: refsLine.map((r) => ({ title: r.title, roles: r.roles, take: r.why }))
    },
    quality_checklist: [
      { group: "Identitas klien (wajib)", items: [
        `Logo ${a.clientName} tampil dan tidak diubah`, pal ? `Hanya memakai palet: ${Object.entries(pal).map(([k, v]) => `${k} ${v}`).join(", ")}` : "Palet netral (belum ada palet klien)",
        kit.typography?.preset ? `Font sesuai brand kit (${[kit.typography.preset, kit.typography.heading, kit.typography.body].filter(Boolean).join(", ")})` : "Font sans netral",
        `Sapaan "${p.tone.address || "Kak"}" konsisten`, ...p.claims_forbidden.slice(0, 6).map((c) => `Tidak ada: ${c}`), ...p.prohibitions.slice(0, 6).map((c) => `Larangan klien dipatuhi: ${c}`)] },
      { group: "Signature Suspend-cy", items: [`Ruang kosong ≥ ${wsMin}%`, "Teks penting di dalam safe zone", `Durasi ≤ ${dur.max}; hook dalam 0,5 detik pertama`, `Tempo ${pace.energy.toLowerCase()} (${pace.shot}/shot)`, `Grading: ${kitGrade ?? GRADE[line]}`, "Closing logo motion 1,5–2,5 detik"] },
      { group: "Umum", items: H.checklist.general }, { group: "Desain", items: H.checklist.design }, { group: "Video", items: H.checklist.video }, { group: "Copy", items: H.checklist.copy }
    ],
    missing_inputs: missing,
    meta: { house_style_version: a.houseVersion, intake_updated_at: a.intakeAt, resolved_at: new Date().toISOString(), manual_fields: Object.keys(a.overrides ?? {}) }
  };
  const out = applyOverrides(spec, a.overrides ?? {});
  // data yang diisi manual lewat overrides tidak lagi dianggap kurang
  const lb = out.locked_brand;
  out.missing_inputs = out.missing_inputs.filter((m) => !(/^Produk/.test(m) && lb.products?.length) && !(/^Palet/.test(m) && lb.palette && Object.keys(lb.palette).length)
    && !(/^Logo/.test(m) && (lb.logo?.asset_id || lb.logo?.wordmark)) && !(/^Font/.test(m) && lb.fonts?.preset));
  return out;
}

/** Brief untuk agen hilir — dibangun HANYA dari Creative Spec. */
export function briefFromSpec(role: "copy" | "design" | "video", s: CreativeSpec) {
  const L = s.locked_brand, G = s.signature_applied, li = (a: string[] = []) => a.map((x) => `- ${x}`).join("\n");
  const head = [`# Brief ${role === "copy" ? "Copywriter" : role === "design" ? "Desainer grafis" : "Videographer & editor"} — ${s.client.name}`, `Bobot: ${s.weight.note}`,
    s.missing_inputs.length ? `## ⚠ Data belum lengkap\n${li(s.missing_inputs)}` : ""].filter(Boolean).join("\n\n");
  const brand = [`## Terkunci dari klien (tidak boleh diubah)`, `- Tone: ${L.tone.summary} · sapaan "${L.tone.address}"`, L.tone.do.length ? `- Lakukan: ${L.tone.do.join("; ")}` : "", L.tone.dont.length ? `- Hindari: ${L.tone.dont.join("; ")}` : "",
    `- Audiens: ${L.audience.primary}`, L.products.length ? `- Produk: ${L.products.map((x) => `${x.name}${x.hero ? " (andalan)" : ""}${x.price ? ` ${x.price}` : ""}`).join(", ")}` : "",
    L.claims.allowed.length ? `- Klaim boleh: ${L.claims.allowed.join("; ")}` : "", `- Klaim DILARANG: ${L.claims.forbidden.join("; ")}`, L.prohibitions.length ? `- Larangan klien: ${L.prohibitions.join("; ")}` : "",
    role !== "copy" ? `- Palet: ${L.palette ? Object.entries(L.palette).map(([k, v]) => `${k} ${v}`).join(", ") : "netral"} — ${L.palette_rule}` : "", role !== "copy" ? `- Font: ${[L.fonts.preset, L.fonts.heading, L.fonts.body].filter(Boolean).join(" · ") || "sans netral"}` : "",
    `- Logo: ${L.logo.rule}`].filter(Boolean).join("\n");
  const sig = role === "copy" ? [`## Signature Suspend-cy · copy`, `Pilar: ${L.pillars.map((x) => x.name).join(", ")}`, `Kata kunci: ${L.keywords.join(", ") || "-"} · Hashtag: ${L.hashtags.join(" ") || "-"}`, li(G.copy.principles), `Hindari kata:\n${li(G.copy.avoid_words)}`, `Hindari pola:\n${li(G.copy.avoid_patterns)}`, `Struktur caption:\n${li(G.copy.caption_structure)}`, `Hook teks: ${G.video.hook.seconds}; maks 7 kata`]
    : role === "design" ? [`## Signature Suspend-cy · desain`, `- Ruang kosong ≥ ${G.always.whitespace_min_pct}% · ${G.always.whitespace}`, `Grid:\n${G.always.grid.map((g) => `- ${g.format} ${g.size}, margin ${g.margin}, ${g.cols}`).join("\n")}`,
        `Safe zone:\n${G.always.safe_zones.map((z) => `- ${z.platform}: atas ${z.top}, bawah ${z.bottom}, kiri ${z.left}, kanan ${z.right}`).join("\n")}`, `Hierarki:\n${G.always.type_scale.map((t) => `- ${t.level}: ${t.size} (${t.use})`).join("\n")}`,
        `Komposisi yang dipakai:\n${G.compositions.map((c) => `- ${c.name}: ${c.how}`).join("\n")}`, `DO:\n${li(G.always.do)}`, `DON'T:\n${li(G.always.dont)}`]
    : [`## Signature Suspend-cy · video`, `- Hook ${G.video.hook.seconds}: ${G.video.hook.rules.join("; ")}`, `- Durasi ideal ${G.video.duration.ideal}, maks ${G.video.duration.max}`, `- Tempo: ${G.video.pacing.shot}/shot — ${G.video.pacing.note}`,
        `Caption:\n${li(G.video.captions)}`, `Motion:\n${li(G.video.motion)}`, `Transisi:\n${li(G.video.transitions)}`, `- Grading: ${G.finishing.grading_preset} (${G.finishing.grading_strength})\n${li(G.finishing.rules)}`, `Closing (${G.video.closing.duration}):\n${li(G.video.closing.rules)}`];
  const ref = [`## Arah referensi`, s.reference_direction.rule, s.reference_direction.mood.length ? `Mood: ${s.reference_direction.mood.join(", ")}` : "",
    li([...s.reference_direction.client_refs.map((r) => `${r.label}: ${r.take}`), ...s.reference_direction.house_refs.map((r) => `${r.title}: ${r.take}`)])].filter(Boolean).join("\n");
  const groups = role === "copy" ? ["Identitas klien (wajib)", "Umum", "Copy"] : role === "design" ? ["Identitas klien (wajib)", "Signature Suspend-cy", "Umum", "Desain"] : ["Identitas klien (wajib)", "Signature Suspend-cy", "Umum", "Video"];
  const chk = `## Checklist sebelum review\n${s.quality_checklist.filter((g) => groups.includes(g.group)).map((g) => `### ${g.group}\n${g.items.map((x) => `- [ ] ${x}`).join("\n")}`).join("\n")}`;
  return [head, brand, sig.filter(Boolean).join("\n\n"), ref, chk].join("\n\n");
}
