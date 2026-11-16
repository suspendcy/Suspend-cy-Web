import schema from "./schema.json";
import defaults from "./default.json";
/**
 * House Style Guide — tipe, akses path, validasi, dan brief untuk agen (copywriter, desainer, videographer/editor).
 * Brief menggabungkan gaya agensi + brand kit klien: warna/font/grading klien SELALU menang atas palet Suspend-cy.
 */
export type Rules = typeof defaults;
export type FieldType = "text" | "textarea" | "list" | "table";
export type Column = { key: string; label: string; kind?: "color" | "pct" };
export type Field = { path: string; type: FieldType; label: string; hint?: string; columns?: Column[] };
export type Section = { key: keyof Rules; code: string; title: string; intro: string; fields: Field[] };
export const SCHEMA = schema as unknown as { sections: Section[]; gallery: { code: string; title: string; intro: string; max_featured: number; roles: [string, string][]; lines: [string, string][]; kinds: [string, string][]; agents: [string, string][] } };
export const DEFAULT_RULES = defaults as Rules;

export type Ref = { id: string; slug?: string | null; title: string; kind: string; roles: string[]; line: string; mood: string[]; product: string | null; agents: string[]; why: string; featured: boolean; sort: number; storage_path: string | null; url: string | null; source: string; credit: string | null; stats: string | null; file_note: string | null; thumb?: string | null };

type J = Record<string, unknown>;
export function getPath(o: unknown, path: string): unknown { return path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as J)[k] : undefined), o); }
export function setPath<T>(o: T, path: string, v: unknown): T {
  const ks = path.split("."), root = structuredClone(o) as J; let cur = root;
  ks.slice(0, -1).forEach((k) => { if (!cur[k] || typeof cur[k] !== "object") cur[k] = {}; cur = cur[k] as J; });
  cur[ks[ks.length - 1]] = v; return root as T;
}
/** Bersihkan & validasi isi dari editor: hanya field yang dikenal skema, string dipangkas, baris kosong dibuang. */
export function cleanRules(input: unknown): { rules: Rules; errors: string[] } {
  let out = {} as J; const errors: string[] = [];
  for (const s of SCHEMA.sections) for (const f of s.fields) {
    const full = `${s.key}.${f.path}`, v = getPath(input, full);
    if (f.type === "text" || f.type === "textarea") {
      const t = typeof v === "string" ? v.trim().slice(0, f.type === "text" ? 300 : 3000) : "";
      out = setPath(out, full, t);
    } else if (f.type === "list") {
      const a = Array.isArray(v) ? v.map((x) => String(x ?? "").trim().slice(0, 400)).filter(Boolean).slice(0, 40) : [];
      out = setPath(out, full, a);
    } else {
      const rows = Array.isArray(v) ? v : [];
      const clean = rows.map((r) => Object.fromEntries((f.columns ?? []).map((c) => [c.key, String((r as J)?.[c.key] ?? "").trim().slice(0, 600)])))
        .filter((r) => Object.values(r).some(Boolean)).slice(0, 30);
      for (const r of clean) for (const c of f.columns ?? []) {
        if (c.kind === "color" && r[c.key] && !/^#[0-9A-Fa-f]{6}$/.test(r[c.key])) errors.push(`${s.code} · ${f.label}: warna "${r[c.key]}" harus format #RRGGBB`);
        if (c.kind === "pct" && r[c.key] && !/^\d{1,2}(\.\d)?%$/.test(r[c.key])) errors.push(`${s.code} · ${f.label}: "${r[c.key]}" harus persen, mis. 14%`);
      }
      out = setPath(out, full, clean);
    }
  }
  if (!String(getPath(out, "identity.philosophy") ?? "").length) errors.push("A · Filosofi belum diisi");
  if (!(getPath(out, "checklist.general") as string[]).length) errors.push("E · Checklist umum minimal 1 butir");
  return { rules: out as unknown as Rules, errors };
}
/** Persentase kelengkapan per bagian (untuk indikator di editor). */
export function completeness(r: unknown) {
  return Object.fromEntries(SCHEMA.sections.map((s) => {
    const filled = s.fields.filter((f) => { const v = getPath(r, `${s.key}.${f.path}`); return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()); }).length;
    return [s.key, Math.round((filled / s.fields.length) * 100)];
  })) as Record<string, number>;
}

type Kit = { palette?: Record<string, string>; grading?: { preset?: string }; typography?: { preset?: string; heading?: string; body?: string }; voice?: string | null; wordmark?: string | null } | null;
const li = (a: string[] | undefined) => (a ?? []).map((x) => `- ${x}`).join("\n");
const tb = (rows: Record<string, string>[] | undefined, keys: string[]) => (rows ?? []).map((r) => `- ${keys.map((k) => r[k]).filter(Boolean).join(" · ")}`).join("\n");
/**
 * Brief ringkas per agen. Belum ada logika AI di sini: teks ini nanti menjadi bagian "system/context" agen di Tahap 4,
 * dan bisa dipakai tim manusia sekarang juga.
 */
export function buildBrief(role: "copy" | "design" | "video", r: Rules, refs: Ref[], client?: { name: string; business_type?: string | null; kit: Kit }) {
  const k = client?.kit, pal = k?.palette ?? {};
  const brand = client ? [
    `## Brand klien: ${client.name}${client.business_type ? ` (${client.business_type})` : ""}`,
    `Warna & font mengikuti brand kit klien, BUKAN palet Suspend-cy.`,
    Object.keys(pal).length ? `- Palet: ${Object.entries(pal).map(([n, h]) => `${n} ${h}`).join(", ")}` : "- Palet: belum diisi klien (pakai netral, tanya tim akun)",
    k?.typography?.preset ? `- Tipografi: ${k.typography.preset}${k.typography.heading ? ` (judul ${k.typography.heading}, isi ${k.typography.body ?? "-"})` : ""}` : "",
    k?.grading?.preset ? `- Preset grading: ${k.grading.preset}` : "",
    k?.voice ? `- Suara brand: ${k.voice}` : "",
    `- Logo wajib tampil di setiap desain & video (closing logo).`
  ].filter(Boolean).join("\n") : "";
  const myRefs = refs.filter((x) => x.agents.includes(role) && x.featured).slice(0, 6).map((x) => `- ${x.title} [${x.roles.join("/")}]: ${x.why}`).join("\n");
  const head = `# Brief ${role === "copy" ? "Copywriter" : role === "design" ? "Desainer grafis" : "Videographer & editor"} — House Style Suspend-cy\nFilosofi: ${r.identity.philosophy}`;
  const body = role === "copy" ? [
    `## Gaya bahasa\n${r.copy.voice}`, `## Prinsip\n${li(r.copy.principles)}`, `## Jangan pakai (terdengar AI)\n${li(r.copy.avoid_words)}\n${li(r.copy.avoid_patterns)}`,
    `## Pola dianjurkan\n${tb(r.copy.good_patterns as unknown as Record<string, string>[], ["name", "example"])}`, `## Struktur caption\n${li(r.copy.caption_structure)}`,
    `## Hook video (teks)\n${r.video.hook.seconds}\n${tb(r.video.hook.patterns as unknown as Record<string, string>[], ["name", "example", "fit"])}`,
    `## Checklist\n${li([...r.checklist.general, ...r.checklist.copy])}`
  ] : role === "design" ? [
    `## Grid\n${tb(r.design.grid as unknown as Record<string, string>[], ["format", "size", "margin", "cols", "note"])}`,
    `## Safe zone\n${tb(r.design.safe_zones as unknown as Record<string, string>[], ["platform", "top", "bottom", "left", "right", "note"]).replace(/ · (\d)/g, " · $1")}`,
    `## Ruang kosong\n${r.design.whitespace}`, `## Hierarki tipografi\n${tb(r.design.type_scale as unknown as Record<string, string>[], ["level", "size", "weight", "use"])}`,
    `## Komposisi\n${tb(r.design.compositions as unknown as Record<string, string>[], ["name", "when", "how"])}`, `## Identitas brand\n${r.design.identity_rule}`,
    `## DO\n${li(r.design.do)}`, `## DON'T\n${li(r.design.dont)}`, `## Checklist\n${li([...r.checklist.general, ...r.checklist.design])}`
  ] : [
    `## Hook (${r.video.hook.seconds})\n${li(r.video.hook.rules)}\n${tb(r.video.hook.patterns as unknown as Record<string, string>[], ["name", "example"])}`,
    `## Durasi\n${tb(r.video.duration as unknown as Record<string, string>[], ["type", "ideal", "max"])}`, `## Tempo potong\n${tb(r.video.pacing as unknown as Record<string, string>[], ["energy", "shot", "use"])}`,
    `## Caption\n${li(r.video.captions)}`, `## Motion\n${li(r.video.motion)}`, `## Transisi\n${li(r.video.transitions)}`,
    `## Grading\n${tb(r.video.grading as unknown as Record<string, string>[], ["preset", "use", "settings"])}\n${li(r.video.grading_rules)}`,
    `## Closing logo (${r.video.closing.duration})\n${li(r.video.closing.rules)}`, `## Audio\n${li(r.video.audio)}`, `## Checklist\n${li([...r.checklist.general, ...r.checklist.video])}`
  ];
  return [head, brand, ...body, myRefs ? `## Referensi acuan (pelajari polanya, jangan ditiru)\n${myRefs}` : ""].filter(Boolean).join("\n\n");
}
