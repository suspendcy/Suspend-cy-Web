import type { CreativeSpec } from "@/lib/agents/style-resolver";
import { resolveGrade, type Grade, type ClientGrade } from "./grade";
/**
 * AGENT EDITOR (perencana, deterministik): analisis footage + naskah slot + Creative Spec → EDL (daftar potongan).
 * Tidak menyentuh berkas; worker yang merender. EDL inilah yang disunting tim saat revisi.
 */
export type Word = { w: string; s: number; e: number };
export type ClipInfo = { id: string; role: "a_roll" | "b_roll"; duration: number; width: number; height: number; hasAudio: boolean; scenes: number[]; silences: [number, number][]; words: Word[] | null };
export type Scene = { t: string; visual: string; voiceover: string; on_screen: string };
export type Script = { duration_s: number; scenes: Scene[]; closing: string } | null;
export type Range = { clip: string; in: number; out: number };
export type Seg = { v: Range; a: Range | null; role: "hook" | "body" | "broll" | "montage"; zoom: number; x: number; label: string };
export type Cap = { s: number; e: number; text: string; key: string | null; est: boolean };
export type Check = { level: "error" | "warn"; msg: string };
export type EDL = {
  v: 1; canvas: { w: 1080; h: 1920; fps: 30 };
  segments: Seg[]; captions: Cap[]; hook_text: { text: string; s: number; e: number } | null;
  caption_style: { font: string; size: number; color: string; key_color: string; y_pct: number; case: "normal" | "upper" };
  music: { track_id: string | null; mood: string[]; energy: string; gain_db: number; duck: boolean; fade_out: number };
  grade: Grade;
  closing: { duration: number; bg: string; logo_asset_id: string | null; wordmark: string; sub: string | null };
  target: { max_s: number; hook_s: [number, number]; shot: [number, number] };
  notes: string[];
};
export type PlanIn = { spec: CreativeSpec; format: string; pillar: string | null; hook: string | null; script: Script; clips: ClipInfo[]; clientGrade?: ClientGrade; handle?: string | null; note?: string | null };

const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (s: string) => Number(s.replace(",", "."));
/** "1,5–3 detik" → [1.5, 3] */
export function parseRange(s: string | undefined, def: [number, number]): [number, number] { const m = (s ?? "").match(/(\d+(?:[.,]\d+)?)\s*[–-]\s*(\d+(?:[.,]\d+)?)/); return m ? [num(m[1]), num(m[2])] : def; }
/** "1:10" → 70 */
export function parseMax(s: string | undefined, def: number) { const m = (s ?? "").match(/(\d+):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : def; }
const toks = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
function sim(a: string, b: string) { const A = new Set(toks(a)), B = new Set(toks(b)); if (!A.size || !B.size) return 0; let n = 0; A.forEach((x) => B.has(x) && n++); return n / Math.min(A.size, B.size); }

type Unit = { clip: string; s: number; e: number; text: string; words: Word[] };
/** Satuan ucapan: frasa dari transkrip (putus di jeda > 0,35 dtk / tanda baca), atau rentang bersuara dari silencedetect. */
export function speechUnits(c: ClipInfo): Unit[] {
  if (c.words && c.words.length) {
    const out: Unit[] = []; let cur: Word[] = [];
    const push = () => { if (cur.length) out.push({ clip: c.id, s: Math.max(0, cur[0].s - 0.08), e: Math.min(c.duration, cur[cur.length - 1].e + 0.15), text: cur.map((w) => w.w).join(" ").replace(/\s+([,.!?])/g, "$1"), words: cur }); cur = []; };
    c.words.forEach((w, i) => { const prev = c.words![i - 1]; if (prev && (w.s - prev.e > 0.35 || /[.!?]$/.test(prev.w))) push(); cur.push(w); }); push();
    return out.filter((u) => u.e - u.s >= 0.4);
  }
  if (!c.hasAudio) return [];
  const out: Unit[] = []; let t = 0;
  for (const [a, b] of [...c.silences].sort((x, y) => x[0] - y[0])) { if (a - t >= 0.5) out.push({ clip: c.id, s: Math.max(0, t - 0.05), e: Math.min(c.duration, a + 0.1), text: "", words: [] }); t = b; }
  if (c.duration - t >= 0.5) out.push({ clip: c.id, s: Math.max(0, t - 0.05), e: c.duration, text: "", words: [] });
  // satu blok panjang tanpa jeda = kemungkinan bukan ucapan (ambience) → dianggap visual
  return out.length === 1 && out[0].e - out[0].s > c.duration * 0.95 && !c.silences.length ? [] : out;
}
/** Potongan visual dari deteksi adegan: [mulai, akhir] per adegan, tanpa 0,2 dtk awal (sering goyang). */
function scenePieces(c: ClipInfo): [number, number][] {
  const cuts = [0, ...c.scenes.filter((x) => x > 0.3 && x < c.duration - 0.3), c.duration];
  return cuts.slice(0, -1).map((a, i) => [a + (i === 0 ? 0.2 : 0.05), cuts[i + 1] - 0.05] as [number, number]).filter(([a, b]) => b - a >= 0.6);
}
/** Pecah ucapan panjang di batas kata supaya ada perubahan visual tiap ≤ maxShot (aturan: maks 6 dtk tanpa perubahan). */
function splitUnit(u: Unit, maxShot: number): Unit[] {
  if (u.e - u.s <= maxShot) return [u];
  const parts: Unit[] = []; let start = u.s, words: Word[] = [];
  if (u.words.length > 2) {
    for (const w of u.words) { words.push(w); if (w.e - start >= maxShot * 0.75) { parts.push({ ...u, s: start, e: w.e + 0.05, words, text: words.map((x) => x.w).join(" ") }); start = w.e + 0.05; words = []; } }
    if (words.length) parts.push({ ...u, s: start, e: u.e, words, text: words.map((x) => x.w).join(" ") });
    return parts;
  }
  const n = Math.ceil((u.e - u.s) / maxShot), d = (u.e - u.s) / n;
  return Array.from({ length: n }, (_, i) => ({ ...u, s: u.s + i * d, e: u.s + (i + 1) * d, words: [], text: "" }));
}

export function planEdit(p: PlanIn): { edl: EDL; checks: Check[] } {
  const V = p.spec.signature_applied.video, L = p.spec.locked_brand, checks: Check[] = [], notes: string[] = [];
  const shot = parseRange(V.pacing.shot, [1.5, 3]), hookS = parseRange(V.hook.seconds, [3, 5]) as [number, number];
  const edu = p.spec.client.line === "academic" || /edukasi|dokumenter|profil/i.test(p.pillar ?? "");
  const max = p.format === "ads" ? 30 : p.format === "story" ? 60 : edu ? Math.max(90, parseMax(V.duration.max, 70)) : parseMax(V.duration.max, 70);
  const closingD = 1.8, room = max - closingD;
  const aroll = p.clips.filter((c) => c.role === "a_roll"), broll = p.clips.filter((c) => c.role === "b_roll" || !c.hasAudio);
  let units = aroll.flatMap(speechUnits);
  const script = p.script, sceneText = (script?.scenes ?? []).map((s) => `${s.voiceover} ${s.on_screen}`);
  // ambil take terakhir bila ada pengulangan kalimat (umumnya take terbaik)
  if (units.some((u) => u.text)) { const keep: Unit[] = []; for (const u of units) { const dup = keep.findIndex((k) => k.text && u.text && sim(k.text, u.text) >= 0.7); if (dup >= 0) { keep.splice(dup, 1); notes.push(`Take berulang dibuang: "${u.text.slice(0, 40)}…" (dipakai take terakhir)`); } keep.push(u); } units = keep; }
  // jeda di dalam satuan dipangkas (jump cut) sudah otomatis karena satuan putus di jeda
  const score = (u: Unit) => (u.text ? Math.max(0, ...sceneText.map((t) => sim(u.text, t))) : 0.5);
  const segs: Seg[] = []; let hookText: EDL["hook_text"] = null;
  const bPieces = broll.flatMap((c) => scenePieces(c).map(([a, b]) => ({ clip: c.id, a, b })));
  let bi = 0; const nextB = (d: number): Range | null => { for (let k = 0; k < bPieces.length; k++) { const pc = bPieces[(bi + k) % bPieces.length]; if (pc.b - pc.a >= d * 0.9) { bi = (bi + k + 1) % bPieces.length; const len = Math.min(d, pc.b - pc.a); return { clip: pc.clip, in: r2(pc.a), out: r2(pc.a + len) }; } } return null; };

  if (units.length) {
    // HOOK: satuan paling mirip adegan pembuka naskah / hook copy, maks 5 dtk, dipindah ke depan
    const hookRef = `${p.hook ?? ""} ${script?.scenes[0]?.voiceover ?? ""} ${script?.scenes[0]?.on_screen ?? ""}`;
    let hi = 0, best = -1; units.forEach((u, i) => { const sc = u.text ? sim(u.text, hookRef) : i === 0 ? 0.1 : 0; if (sc > best) { best = sc; hi = i; } });
    const hook = units.splice(hi, 1)[0];
    if (hook.e - hook.s > hookS[1]) { const ws = hook.words.filter((w) => w.e - hook.s <= hookS[1]); hook.e = ws.length ? ws[ws.length - 1].e + 0.12 : hook.s + hookS[1]; hook.words = ws; hook.text = ws.map((w) => w.w).join(" "); }
    if (hi > 0) notes.push(`Hook diambil dari kalimat ke-${hi + 1} footage supaya 3 detik pertama langsung kuat`);
    // durasi maksimum: buang satuan paling tidak relevan dengan naskah dari belakang
    let total = hook.e - hook.s + units.reduce((a, u) => a + u.e - u.s, 0);
    while (total > room && units.length) { let wi = units.length - 1, ws = Infinity; units.forEach((u, i) => { const s = score(u) - i * 0.001; if (s < ws) { ws = s; wi = i; } }); const [d] = units.splice(wi, 1); total -= d.e - d.s; notes.push(`Dipotong karena melebihi durasi maks ${Math.floor(max / 60)}:${String(max % 60).padStart(2, "0")}: "${(d.text || "ucapan tanpa transkrip").slice(0, 40)}"`); }
    const maxShot = Math.min(6, Math.max(shot[1] * 1.6, 3));
    const all = [hook, ...units].flatMap((u) => splitUnit(u, maxShot));
    let z = 1, k = 0;
    all.forEach((u, i) => {
      const d = u.e - u.s, isHook = i === 0 || (all[i - 1] && u.clip === hook.clip && u.s >= hook.s && u.e <= hook.e + 0.01 && i < 3 && segs.every((s) => s.role === "hook"));
      const a: Range = { clip: u.clip, in: r2(u.s), out: r2(u.e) };
      // setiap potongan ke-3 (bukan hook) jadi b-roll dengan suara A-roll tetap jalan (L-cut)
      const b = !isHook && bPieces.length && k % 3 === 2 && d >= 1 ? nextB(d) : null;
      if (b) segs.push({ v: b, a, role: "broll", zoom: 1, x: 0.5, label: "B-roll menutup ucapan" });
      else { z = segs.length && segs[segs.length - 1].v.clip === u.clip && segs[segs.length - 1].role !== "broll" ? (z === 1 ? 1.12 : 1) : 1; segs.push({ v: { ...a }, a, role: isHook ? "hook" : "body", zoom: z, x: 0.5, label: u.text.slice(0, 60) }); }
      if (!isHook) k++;
    });
  } else {
    // MONTASE: tidak ada ucapan → potong visual mengikuti tempo, musik jadi suara utama
    const target = Math.min(room, script?.duration_s ? script.duration_s : 20);
    let t = 0, i = 0; const lens = [shot[0], (shot[0] + shot[1]) / 2, shot[1], (shot[0] + shot[1]) / 2];
    if (!bPieces.length) { const c = p.clips[0]; if (c) bPieces.push({ clip: c.id, a: 0.2, b: c.duration }); }
    while (t < target && bPieces.length && i < 80) { const want = i === 0 ? Math.min(hookS[0], 3) : lens[i % lens.length]; const v = nextB(Math.min(want, target - t)) ?? (() => { const pc = bPieces[i % bPieces.length]; const len = Math.min(want, pc.b - pc.a); return { clip: pc.clip, in: r2(pc.a), out: r2(pc.a + len) }; })(); if (v.out - v.in < 0.4) break; segs.push({ v, a: null, role: i === 0 ? "hook" : "montage", zoom: 1, x: 0.5, label: script?.scenes[Math.min(i, (script?.scenes.length ?? 1) - 1)]?.visual ?? "" }); t += v.out - v.in; i++; }
    notes.push("Footage tanpa ucapan: dibuat montase mengikuti tempo signature, teks layar dari naskah");
    const used = new Set(segs.map((x) => `${x.v.clip}:${x.v.in}`)); if (used.size < segs.length) checks.push({ level: "warn", msg: `Footage kurang untuk ${Math.round(target)} dtk — ${segs.length - used.size} potongan diulang. Tambah B-roll atau perpendek target.` });
  }
  // CAPTION: dari transkrip (dipetakan ke timeline hasil) atau perkiraan dari naskah
  const caps: Cap[] = []; let t0 = 0;
  const kw = new Set(toks(`${p.hook ?? ""} ${(script?.scenes ?? []).map((s) => s.on_screen).join(" ")} ${(L.products ?? []).map((x: { name?: string } | string) => (typeof x === "string" ? x : x.name ?? "")).join(" ")}`));
  const group = (ws: { w: string; s: number; e: number }[], est: boolean) => {
    let cur: typeof ws = [];
    const flush = () => { if (!cur.length) return; const text = cur.map((x) => x.w).join(" "); const key = cur.map((x) => x.w).find((w) => kw.has(toks(w)[0] ?? "")) ?? cur.reduce((a, b) => (b.w.length > a.w.length ? b : a)).w; caps.push({ s: r2(cur[0].s), e: r2(cur[cur.length - 1].e), text, key: key.replace(/[^\p{L}\p{N}-]/gu, "") || null, est }); cur = []; };
    ws.forEach((w, i) => { const len = cur.map((x) => x.w).join(" ").length + w.w.length; if (cur.length && (cur.length >= 4 || len > 18 || w.s - ws[i - 1].e > 0.3)) flush(); cur.push(w); }); flush();
  };
  const timeline: { seg: Seg; at: number }[] = []; segs.forEach((s) => { timeline.push({ seg: s, at: t0 }); t0 += s.v.out - s.v.in; });
  const spoken = timeline.filter((x) => x.seg.a);
  const clipWords = new Map(p.clips.map((c) => [c.id, c.words ?? []]));
  if (spoken.some((x) => (clipWords.get(x.seg.a!.clip) ?? []).length)) {
    const ws: { w: string; s: number; e: number }[] = [];
    spoken.forEach(({ seg, at }) => (clipWords.get(seg.a!.clip) ?? []).filter((w) => w.s >= seg.a!.in - 0.02 && w.e <= seg.a!.out + 0.05).forEach((w) => ws.push({ w: w.w, s: at + w.s - seg.a!.in, e: Math.min(at + seg.a!.out - seg.a!.in, at + w.e - seg.a!.in) })));
    group(ws, false);
  } else {
    // tanpa transkrip: teks voice-over naskah dibagi rata ke durasi ucapan (perkiraan, wajib dicek manual)
    if (!spoken.length) {
      // montase: satu teks layar per adegan naskah, dibagi rata di sepanjang video
      const sc = (script?.scenes ?? []).filter((x) => x.on_screen), per = t0 / Math.max(1, sc.length);
      sc.forEach((x, i) => caps.push({ s: r2(i * per + 0.15), e: r2((i + 1) * per - 0.15), text: x.on_screen, key: null, est: true }));
    }
    const text = spoken.length ? (script?.scenes ?? []).map((s) => s.voiceover).join(" ") : "";
    const words = text.split(/\s+/).filter(Boolean), span = spoken.length ? spoken : timeline;
    const dur = span.reduce((a, x) => a + (x.seg.v.out - x.seg.v.in), 0);
    if (words.length && dur > 0) { const per = dur / words.length; let acc = 0; const ws: { w: string; s: number; e: number }[] = []; let si = 0, used = 0;
      words.forEach((w) => { while (si < span.length && used + per > span[si].seg.v.out - span[si].seg.v.in + 0.001) { si++; used = 0; } const at = (span[si] ?? span[span.length - 1]).at + used; ws.push({ w, s: at, e: at + per * 0.95 }); used += per; acc += per; });
      group(ws, true); checks.push({ level: "warn", msg: "Caption diperkirakan dari naskah (belum ada transkripsi Whisper). Cek waktu & ejaan sebelum disetujui." }); }
  }
  const total = r2(t0);
  hookText = { text: (p.hook || script?.scenes[0]?.on_screen || "").split(/\s+/).slice(0, 7).join(" "), s: 0, e: r2(Math.min(hookS[1], Math.max(hookS[0], segs[0] ? segs[0].v.out - segs[0].v.in : hookS[0]))) };
  if (!hookText.text) hookText = null;
  // CEK
  const h0 = segs.filter((s) => s.role === "hook").reduce((a, s) => a + s.v.out - s.v.in, 0);
  if (!segs.length) checks.push({ level: "error", msg: "Tidak ada potongan yang bisa dipakai dari footage ini." });
  if (h0 > hookS[1] + 0.3) checks.push({ level: "warn", msg: `Hook ${h0.toFixed(1)} dtk — House Style: ${hookS[0]}–${hookS[1]} dtk.` });
  if (total + closingD > max + 0.5) checks.push({ level: "error", msg: `Durasi ${Math.round(total + closingD)} dtk melebihi maksimum ${max} dtk.` });
  segs.forEach((s, i) => { if (s.v.out - s.v.in > 6.05 && !edu) checks.push({ level: "warn", msg: `Potongan ${i + 1} ${(s.v.out - s.v.in).toFixed(1)} dtk tanpa perubahan visual (maks 6 dtk).` }); });
  const src = p.clips.find((c) => c.width && c.height); if (src && src.width / src.height > 0.6) notes.push("Reframe 9:16 dari footage horizontal: potong tengah. Geser posisi per potongan di editor bila subjek di pinggir.");
  if (!L.logo.asset_id) checks.push({ level: "warn", msg: "Logo klien belum ada — closing memakai wordmark. Unggah logo di brand kit." });
  if (!broll.length && units.length) notes.push("Tidak ada B-roll: perubahan visual memakai punch-in (zoom 112%) bergantian.");
  if (p.note) notes.push(`Catatan revisi: ${p.note}`);
  const pal = (L.palette ?? {}) as Record<string, string>;
  const energy = /tinggi/i.test(V.pacing.energy) ? "tinggi" : /tenang/i.test(V.pacing.energy) ? "tenang" : "sedang";
  const edl: EDL = {
    v: 1, canvas: { w: 1080, h: 1920, fps: 30 }, segments: segs, captions: caps, hook_text: hookText,
    caption_style: { font: L.fonts.body || L.fonts.heading || "Inter", size: 64, color: "#FFFFFF", key_color: pal.accent || pal.primary || "#FFC233", y_pct: 0.66, case: "normal" },
    music: { track_id: null, mood: p.spec.reference_direction.mood.slice(0, 4), energy, gain_db: units.length ? -17 : -6, duck: units.length > 0, fade_out: 1.2 },
    grade: resolveGrade(p.spec.signature_applied.finishing.grading_preset, p.spec.signature_applied.finishing.grading_strength, p.clientGrade),
    closing: { duration: closingD, bg: pal.primary || "#0D1B3D", logo_asset_id: L.logo.asset_id ?? null, wordmark: L.logo.wordmark || p.spec.client.name, sub: p.handle ? "@" + p.handle.replace(/^@/, "") : null },
    target: { max_s: max, hook_s: hookS, shot }, notes
  };
  return { edl, checks };
}
export const edlDuration = (e: Pick<EDL, "segments" | "closing">) => r2(e.segments.reduce((a, s) => a + s.v.out - s.v.in, 0) + e.closing.duration);
