import { execFile } from "child_process";
import { promisify } from "util";
import { readFile } from "fs/promises";
import type { Word } from "./plan";
/**
 * Transkripsi Whisper dengan stempel waktu per kata. Urutan: whisper.cpp lokal (gratis) → OpenAI Whisper API (berbayar, opsional) → tidak ada.
 * TRANSCRIBE_PROVIDER = whispercpp | openai | none (default: whispercpp bila WHISPER_CPP_BIN ada).
 */
const run = promisify(execFile);
export type TranscribeEngine = "whisper.cpp" | "openai-whisper" | "none";
export function transcribeEngine(): TranscribeEngine {
  const p = (process.env.TRANSCRIBE_PROVIDER || "").toLowerCase();
  if (p === "none") return "none";
  if (p === "openai" && process.env.OPENAI_API_KEY) return "openai-whisper";
  if (process.env.WHISPER_CPP_BIN && process.env.WHISPER_MODEL) return "whisper.cpp";
  if (process.env.OPENAI_API_KEY && p !== "whispercpp") return "openai-whisper";
  return "none";
}
/** wav 16 kHz mono → kata + waktu (detik). */
export async function transcribe(wav: string, lang = "id"): Promise<Word[] | null> {
  const eng = transcribeEngine();
  if (eng === "whisper.cpp") {
    // whisper.cpp: -ojf = JSON lengkap dengan token & offset; -ml 1 = satu kata per segmen
    await run(process.env.WHISPER_CPP_BIN!, ["-m", process.env.WHISPER_MODEL!, "-f", wav, "-l", lang, "-ml", "1", "-sow", "-oj", "-of", wav], { maxBuffer: 1 << 26, timeout: 20 * 60e3 });
    const j = JSON.parse(await readFile(wav + ".json", "utf8")) as { transcription: { offsets: { from: number; to: number }; text: string }[] };
    return j.transcription.map((s) => ({ w: s.text.trim(), s: s.offsets.from / 1000, e: s.offsets.to / 1000 })).filter((x) => x.w);
  }
  if (eng === "openai-whisper") {
    const fd = new FormData();
    fd.append("file", new Blob([await readFile(wav)], { type: "audio/wav" }), "audio.wav");
    fd.append("model", "whisper-1"); fd.append("language", lang); fd.append("response_format", "verbose_json"); fd.append("timestamp_granularities[]", "word");
    const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: fd });
    if (!r.ok) throw new Error(`Whisper API ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = (await r.json()) as { words?: { word: string; start: number; end: number }[] };
    return (j.words ?? []).map((x) => ({ w: x.word.trim(), s: x.start, e: x.end }));
  }
  return null;
}
