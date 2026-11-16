import type { EDL, ClipInfo, Cap, Seg } from "./plan";
import { edlDuration } from "./plan";
/** Validasi EDL hasil suntingan tim (revisi) + pemetaan ulang caption + pemilihan musik. Murni, dipakai worker & API. */
const r2 = (n: number) => Math.round(n * 100) / 100;
export type EditableEdl = EDL & { captions_manual?: boolean };

export function remapCaptions(segs: Seg[], clips: Pick<ClipInfo, "id" | "words">[]): Cap[] {
  const words = new Map(clips.map((c) => [c.id, c.words ?? []])); const ws: { w: string; s: number; e: number }[] = []; let at = 0;
  for (const s of segs) { const d = s.v.out - s.v.in; if (s.a) (words.get(s.a.clip) ?? []).filter((w) => w.s >= s.a!.in - 0.02 && w.e <= s.a!.out + 0.05).forEach((w) => ws.push({ w: w.w, s: at + w.s - s.a!.in, e: Math.min(at + d, at + w.e - s.a!.in) })); at += d; }
  const caps: Cap[] = []; let cur: typeof ws = [];
  const flush = () => { if (!cur.length) return; const key = cur.reduce((a, b) => (b.w.length > a.w.length ? b : a)).w.replace(/[^\p{L}\p{N}-]/gu, ""); caps.push({ s: r2(cur[0].s), e: r2(cur[cur.length - 1].e), text: cur.map((x) => x.w).join(" "), key: key || null, est: false }); cur = []; };
  ws.forEach((w, i) => { if (cur.length && (cur.length >= 4 || cur.map((x) => x.w).join(" ").length + w.w.length > 18 || w.s - ws[i - 1].e > 0.3)) flush(); cur.push(w); }); flush();
  return caps;
}

export function validateEdl(input: EditableEdl, clips: Pick<ClipInfo, "id" | "duration" | "hasAudio" | "words">[]): { edl: EDL; checks: { level: "error" | "warn"; msg: string }[] } {
  const checks: { level: "error" | "warn"; msg: string }[] = [], byId = new Map(clips.map((c) => [c.id, c]));
  const fix = (r: { clip: string; in: number; out: number } | null) => { if (!r) return null; const c = byId.get(r.clip); if (!c) return null; const a = Math.max(0, Math.min(c.duration - 0.1, Number(r.in) || 0)), b = Math.max(a + 0.1, Math.min(c.duration, Number(r.out) || 0)); return { clip: r.clip, in: r2(a), out: r2(b) }; };
  const segments = (input.segments ?? []).map((s) => ({ ...s, v: fix(s.v)!, a: s.a ? fix(s.a) : null, zoom: Math.min(1.6, Math.max(1, Number(s.zoom) || 1)), x: Math.min(1, Math.max(0, Number(s.x ?? 0.5))) })).filter((s) => s.v);
  if (segments.length !== (input.segments ?? []).length) checks.push({ level: "warn", msg: "Sebagian potongan merujuk footage yang sudah dihapus — dilewati." });
  if (!segments.length) throw new Error("EDL tidak punya potongan yang valid");
  const anyWords = clips.some((c) => c.words?.length);
  const captions = input.captions_manual || !anyWords ? (input.captions ?? []).map((c) => ({ ...c, s: r2(Math.max(0, c.s)), e: r2(Math.max(c.s + 0.2, c.e)), text: String(c.text).slice(0, 80) })) : remapCaptions(segments, clips);
  if (!anyWords && !input.captions_manual) checks.push({ level: "warn", msg: "Caption tidak dipetakan ulang otomatis (tanpa transkrip). Pastikan waktunya masih pas setelah potongan diubah." });
  const edl: EDL = { ...input, segments, captions, music: { ...input.music, gain_db: Math.max(-30, Math.min(0, Number(input.music.gain_db) || -17)) }, closing: { ...input.closing, duration: Math.max(1.5, Math.min(2.5, Number(input.closing.duration) || 1.8)) } };
  const total = edlDuration(edl);
  if (total > edl.target.max_s + 0.5) checks.push({ level: "error", msg: `Durasi ${Math.round(total)} dtk melebihi maksimum ${edl.target.max_s} dtk.` });
  const hook = segments.filter((s) => s.role === "hook").reduce((a, s) => a + s.v.out - s.v.in, 0);
  if (hook > edl.target.hook_s[1] + 0.3) checks.push({ level: "warn", msg: `Hook ${hook.toFixed(1)} dtk — House Style: ${edl.target.hook_s[0]}–${edl.target.hook_s[1]} dtk.` });
  return { edl, checks };
}

export function pickMusic(tracks: { id: string; mood: string[]; energy: string; license: string }[], want: EDL["music"]) {
  const m = new Set(want.mood.map((x) => x.toLowerCase()));
  const sc = tracks.filter((t) => t.license && t.license.length >= 8).map((t) => ({ id: t.id, s: (t.energy === want.energy ? 2 : 0) + t.mood.filter((x) => m.has(x.toLowerCase())).length }));
  sc.sort((a, b) => b.s - a.s);
  return sc[0]?.id ?? null;
}
