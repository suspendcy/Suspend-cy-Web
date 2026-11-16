import type { EDL, Cap } from "./plan";
import { gradeFilter } from "./grade";
/** Penyusun perintah ffmpeg (murni, bisa diuji): EDL → argumen ffmpeg + berkas caption .ass + .srt. */

const hex2ass = (h: string) => { const x = h.replace("#", "").padEnd(6, "0"); return `&H00${x.slice(4, 6)}${x.slice(2, 4)}${x.slice(0, 2)}&`.toUpperCase(); };
const ts = (t: number) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${h}:${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`; };
const srtTs = (t: number) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000); return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
const assEsc = (s: string) => s.replace(/\\/g, "＼").replace(/[{}]/g, "").replace(/\n/g, "\\N");

/** Caption ASS: 2–4 kata per baris, kata kunci warna aksen brand, bayangan tipis (bukan outline tebal), masuk ease-out 0,2 dtk. */
export function buildAss(e: EDL) {
  const st = e.caption_style, { w, h } = e.canvas, marginV = Math.round(h * (1 - st.y_pct));
  const head = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${st.font},${st.size},${hex2ass(st.color)},${hex2ass(st.key_color)},&H64000000&,&H78000000&,-1,0,0,0,100,100,0,0,1,0,3,2,90,90,${marginV},1
Style: Hook,${st.font},${Math.round(st.size * 1.3)},${hex2ass(st.color)},${hex2ass(st.key_color)},&H64000000&,&H78000000&,-1,0,0,0,100,100,0,0,1,0,4,5,90,90,0,1

[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const anim = "{\\fad(120,60)\\fscx94\\fscy94\\t(0,200,0.5,\\fscx100\\fscy100)}";
  const lines: string[] = [];
  if (e.hook_text) lines.push(`Dialogue: 1,${ts(e.hook_text.s)},${ts(e.hook_text.e)},Hook,,0,0,0,,{\\pos(${w / 2},${Math.round(h * 0.3)})}${anim}${assEsc(e.hook_text.text)}`);
  e.captions.forEach((c: Cap) => {
    if (e.hook_text && c.s < e.hook_text.e - 0.05 && c.text.toLowerCase() === e.hook_text.text.toLowerCase()) return;
    const text = (st.case === "upper" ? c.text.toUpperCase() : c.text).split(/\s+/).map((wd) => c.key && wd.replace(/[^\p{L}\p{N}-]/gu, "").toLowerCase() === c.key.toLowerCase() ? `{\\c${hex2ass(st.key_color)}}${assEsc(wd)}{\\c${hex2ass(st.color)}}` : assEsc(wd)).join(" ");
    lines.push(`Dialogue: 0,${ts(c.s)},${ts(Math.max(c.e, c.s + 0.35))},Cap,,0,0,0,,${anim}${text}`);
  });
  return head + lines.join("\n") + "\n";
}
export function buildSrt(e: EDL) { return e.captions.map((c, i) => `${i + 1}\n${srtTs(c.s)} --> ${srtTs(Math.max(c.e, c.s + 0.35))}\n${c.text}\n`).join("\n"); }

export type RenderInputs = {
  clips: Record<string, { path: string; width: number; height: number; hasAudio: boolean }>;
  music: { path: string } | null; logo: { path: string } | null; assPath: string; fontsDir: string | null; fontFile: string | null; out: string; preset?: string; crf?: number;
};
/** EDL → argumen ffmpeg. Grading per potongan (closing logo tidak digrade), caption ASS, musik ducking, loudness −14 LUFS. */
export function buildFfmpegArgs(e: EDL, I: RenderInputs): string[] {
  const { w, h, fps } = e.canvas, args: string[] = ["-y", "-hide_banner", "-loglevel", "error"], fc: string[] = [];
  const idx: Record<string, number> = {}; let n = 0;
  for (const [id, c] of Object.entries(I.clips)) { args.push("-i", c.path); idx[id] = n++; }
  const mIdx = I.music ? (args.push("-stream_loop", "-1", "-i", I.music.path), n++) : -1;
  const lIdx = I.logo ? (args.push("-loop", "1", "-i", I.logo.path), n++) : -1;
  const grade = gradeFilter(e.grade), labels: string[] = [];
  e.segments.forEach((s, k) => {
    const c = I.clips[s.v.clip]; if (!c) throw new Error(`Klip ${s.v.clip} tidak ada`);
    const d = Math.max(0.1, s.v.out - s.v.in), sc = Math.max(w / c.width, h / c.height) * (s.zoom || 1);
    const sw = Math.ceil((c.width * sc) / 2) * 2, sh = Math.ceil((c.height * sc) / 2) * 2, cx = Math.round((sw - w) * Math.min(1, Math.max(0, s.x ?? 0.5))), cy = Math.round((sh - h) / 2);
    fc.push(`[${idx[s.v.clip]}:v]trim=start=${s.v.in}:end=${s.v.in + d},setpts=PTS-STARTPTS,scale=${sw}:${sh}:flags=lanczos,crop=${w}:${h}:${cx}:${cy},fps=${fps},setsar=1,${grade},format=yuv420p[v${k}]`);
    const a = s.a && I.clips[s.a.clip]?.hasAudio ? s.a : null;
    if (a) { const ad = Math.max(0.1, a.out - a.in), fit = Math.abs(ad - d) > 0.02 ? `,apad,atrim=end=${d}` : "";
      fc.push(`[${idx[a.clip]}:a]atrim=start=${a.in}:end=${a.in + ad},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, Math.min(ad, d) - 0.03)}:d=0.03${fit}[a${k}]`); }
    else fc.push(`anullsrc=r=48000:cl=stereo,atrim=end=${d}[a${k}]`);
    labels.push(`[v${k}][a${k}]`);
  });
  // closing logo: latar warna brand, logo masuk scale 96→100% + fade (ease-out), tidak digrade
  const C = e.closing, cd = C.duration, k = e.segments.length;
  fc.push(`color=c=${C.bg.replace("#", "0x")}:s=${w}x${h}:r=${fps}:d=${cd},format=yuv420p[cbg]`);
  const txt = (t: string, y: number, size: number) => `drawtext=${I.fontFile ? `fontfile='${I.fontFile}':` : ""}text='${t.replace(/[':\\%]/g, "")}':fontsize=${size}:fontcolor=white:x=(w-text_w)/2:y=${y}:alpha='min(1,t/0.45)'`;
  if (lIdx >= 0) {
    fc.push(`[${lIdx}:v]format=rgba,scale=w='trunc(${Math.round(w * 0.42)}*(0.96+0.04*min(1,t/0.45)*(2-min(1,t/0.45)))/2)*2':h=-2:eval=frame,fade=t=in:st=0:d=0.45:alpha=1,trim=duration=${cd}[lg]`);
    fc.push(`[cbg][lg]overlay=x=(W-w)/2:y=(H-h)/2-40:eval=frame:shortest=1${C.sub ? "," + txt(C.sub, Math.round(h / 2 + 220), 44) : ""}[vc]`);
  } else fc.push(`[cbg]${txt(C.wordmark, Math.round(h / 2 - 60), 96)}${C.sub ? "," + txt(C.sub, Math.round(h / 2 + 80), 44) : ""}[vc]`);
  fc.push(`anullsrc=r=48000:cl=stereo,atrim=end=${cd}[ac]`);
  labels.push("[vc][ac]");
  fc.push(`${labels.join("")}concat=n=${k + 1}:v=1:a=1[vcat][acat]`);
  const body = e.segments.reduce((a, s) => a + Math.max(0.1, s.v.out - s.v.in), 0), total = Math.round((body + cd) * 100) / 100;
  const assOpt = `ass='${I.assPath.replace(/'/g, "")}'${I.fontsDir ? `:fontsdir='${I.fontsDir}'` : ""}`;
  fc.push(`[vcat]${assOpt}[vout]`);
  const hasVoice = e.segments.some((s) => s.a);
  fc.push(`[acat]highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=10:release=200[vo]`);
  if (mIdx >= 0) {
    const M = e.music;
    fc.push(`[${mIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=end=${total},asetpts=PTS-STARTPTS,volume=${M.gain_db}dB,afade=t=in:d=0.5,afade=t=out:st=${Math.max(0, total - M.fade_out)}:d=${M.fade_out}[mu]`);
    if (hasVoice && M.duck) fc.push(`[vo]asplit=2[vo1][vok]`, `[mu][vok]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=350[mud]`, `[vo1][mud]amix=inputs=2:duration=first:normalize=0[mix]`);
    else fc.push(`[vo][mu]amix=inputs=2:duration=first:normalize=0[mix]`);
  } else fc.push(`[vo]anull[mix]`);
  fc.push(`[mix]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`);
  args.push("-filter_complex", fc.join(";"), "-map", "[vout]", "-map", "[aout]", "-t", String(total),
    "-c:v", "libx264", "-preset", I.preset ?? "veryfast", "-crf", String(I.crf ?? 20), "-pix_fmt", "yuv420p", "-r", String(fps),
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", I.out);
  return args;
}
