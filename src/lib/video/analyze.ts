import { execFile } from "child_process";
import { promisify } from "util";
import type { ClipInfo, Word } from "./plan";
/** Analisis footage dengan ffmpeg/ffprobe (berjalan di worker, bukan di Vercel). */
const run = promisify(execFile);
const FF = process.env.FFMPEG_BIN || "ffmpeg", FP = process.env.FFPROBE_BIN || "ffprobe";

export async function probe(path: string) {
  const { stdout } = await run(FP, ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", path], { maxBuffer: 1 << 24 });
  const j = JSON.parse(stdout), v = j.streams.find((s: { codec_type: string }) => s.codec_type === "video"), a = j.streams.find((s: { codec_type: string }) => s.codec_type === "audio");
  if (!v) throw new Error("Berkas tidak berisi video");
  const rot = Number(v.tags?.rotate ?? v.side_data_list?.find((d: { rotation?: number }) => d.rotation != null)?.rotation ?? 0);
  let width = v.width, height = v.height; if (Math.abs(rot) === 90 || Math.abs(rot) === 270) [width, height] = [height, width];
  const [n, d] = String(v.avg_frame_rate || "30/1").split("/").map(Number);
  return { duration: Number(j.format.duration ?? v.duration ?? 0), width, height, fps: d ? n / d : 30, rotation: rot, hasAudio: !!a, codec: v.codec_name as string, size: Number(j.format.size ?? 0) };
}
/** Pergantian adegan (scdet/select scene > ambang) → detik. */
export async function detectScenes(path: string, threshold = 0.3) {
  const { stderr } = await run(FF, ["-hide_banner", "-i", path, "-an", "-vf", `scale=320:-2,select='gt(scene,${threshold})',showinfo`, "-f", "null", "-"], { maxBuffer: 1 << 26 });
  return Array.from(stderr.matchAll(/pts_time:([\d.]+)/g), (m) => Number(m[1]));
}
/** Jeda/hening (silencedetect). */
export async function detectSilences(path: string, noiseDb = -32, minDur = 0.35): Promise<[number, number][]> {
  const { stderr } = await run(FF, ["-hide_banner", "-i", path, "-vn", "-af", `silencedetect=noise=${noiseDb}dB:d=${minDur}`, "-f", "null", "-"], { maxBuffer: 1 << 26 });
  const out: [number, number][] = []; let s: number | null = null;
  for (const line of stderr.split("\n")) { const a = line.match(/silence_start: ([\d.]+)/), b = line.match(/silence_end: ([\d.]+)/); if (a) s = Number(a[1]); if (b && s != null) { out.push([s, Number(b[1])]); s = null; } }
  return out;
}
export async function extractWav(path: string, out: string) { await run(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", out]); return out; }
export async function thumbnail(video: string, out: string, at = 0.6) { await run(FF, ["-y", "-hide_banner", "-loglevel", "error", "-ss", String(at), "-i", video, "-frames:v", "1", "-vf", "scale=540:-2", out]); return out; }
export async function ffmpeg(args: string[]) { const { stderr } = await run(FF, args, { maxBuffer: 1 << 26 }); return stderr; }
export async function analyzeClip(id: string, role: "a_roll" | "b_roll", path: string, words: Word[] | null): Promise<ClipInfo & { fps: number }> {
  const p = await probe(path);
  const [scenes, silences] = await Promise.all([detectScenes(path), p.hasAudio ? detectSilences(path) : Promise.resolve([] as [number, number][])]);
  return { id, role, duration: p.duration, width: p.width, height: p.height, hasAudio: p.hasAudio, scenes, silences, words, fps: p.fps };
}
