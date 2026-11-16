/**
 * Color grading = preset dasar House Style (dipilih Creative Spec per lini) + koreksi khusus klien (brand kit).
 * Prinsip House Style: seimbang, tidak over; saturasi maks +15; putih tetap putih; kulit natural.
 * Nilai dalam "poin" seperti di aplikasi edit (−100..100); diterjemahkan ke filter ffmpeg eq + colortemperature.
 */
export type Grade = { preset: string; exposure: number; contrast: number; saturation: number; temperature: number; tint: number; strength: number };
export type ClientGrade = Partial<Pick<Grade, "exposure" | "contrast" | "saturation" | "temperature" | "tint">> & { preset?: string; strength?: number };
const P: Record<string, Omit<Grade, "preset" | "strength">> = {
  "Natural Clean":        { exposure: 0, contrast: 5,  saturation: 3,  temperature: 0,  tint: 0 },
  "Warm Lifestyle":       { exposure: 2, contrast: 8,  saturation: 5,  temperature: 7,  tint: 0 },
  "Soft Pastel":          { exposure: 4, contrast: -5, saturation: -5, temperature: 0,  tint: 2 },
  "Moody Editorial":      { exposure: -3, contrast: 10, saturation: -10, temperature: 2, tint: 0 },
  "Bright Retail":        { exposure: 6, contrast: 5,  saturation: 8,  temperature: 0,  tint: 0 },
  "Documentary Neutral":  { exposure: 0, contrast: 3,  saturation: -5, temperature: 2,  tint: 0 },
  "Tema Decor":           { exposure: 2, contrast: 4,  saturation: 2,  temperature: 0,  tint: 0 }
};
export const GRADE_PRESETS = Object.keys(P);
const STRENGTH: Record<string, number> = { ringan: 0.5, sedang: 0.8, kuat: 1 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function presetName(s: string | null | undefined) { const n = (s ?? "").replace(/\s*\(.*\)\s*$/, "").trim(); return P[n] ? n : "Natural Clean"; }

/** Gabungkan preset (dari spec) + grading klien. Klien menimpa preset bila memilih preset lain; koreksi poin ditambahkan. */
export function resolveGrade(specPreset: string | null | undefined, strengthWord: string | null | undefined, client: ClientGrade = {}): Grade {
  const preset = presetName(client.preset || specPreset), base = P[preset];
  const strength = clamp(client.strength ?? STRENGTH[(strengthWord ?? "sedang").toLowerCase()] ?? 0.8, 0, 1);
  const add = (k: keyof typeof base) => base[k] + (client[k] ?? 0);
  return { preset, strength, exposure: clamp(add("exposure"), -20, 20), contrast: clamp(add("contrast"), -20, 20), saturation: clamp(add("saturation"), -30, 15), temperature: clamp(add("temperature"), -20, 20), tint: clamp(add("tint"), -10, 10) };
}
/** Rantai filter ffmpeg. Diterapkan per potongan footage (bukan ke closing logo, supaya warna logo tetap persis). */
export function gradeFilter(g: Grade) {
  const k = g.strength, r3 = (n: number) => Math.round(n * 1000) / 1000;
  const parts = [`eq=contrast=${r3(1 + (g.contrast / 100) * k)}:saturation=${r3(1 + (g.saturation / 100) * k)}:brightness=${r3((g.exposure / 100) * 0.5 * k)}`];
  if (Math.abs(g.temperature * k) >= 0.5) parts.push(`colortemperature=temperature=${Math.round(6500 - g.temperature * k * 90)}:mix=0.6:pl=1`);
  if (Math.abs(g.tint * k) >= 0.5) { const t = r3((g.tint / 100) * k * 0.6); parts.push(`colorbalance=rm=${t}:gm=${r3(-t)}:bm=${t}:pl=1`); }
  return parts.join(",");
}
export function describeGrade(g: Grade) {
  const f = (n: number) => (n > 0 ? "+" : "") + Math.round(n * g.strength);
  return `${g.preset} · kekuatan ${Math.round(g.strength * 100)}% · eksposur ${f(g.exposure)}, kontras ${f(g.contrast)}, saturasi ${f(g.saturation)}, suhu ${f(g.temperature)}`;
}
