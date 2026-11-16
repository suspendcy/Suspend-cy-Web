/**
 * WORKER VIDEO — Agent Editor/Videographer Suspend-cy.
 * Jalankan di komputer studio / VPS yang punya ffmpeg (+ whisper.cpp opsional):
 *   npx tsx --tsconfig tsconfig.json scripts/video-worker.ts           (terus berjalan, cek antrean tiap 15 dtk)
 *   npx tsx --tsconfig tsconfig.json scripts/video-worker.ts --once    (proses satu antrean lalu keluar; cocok untuk cron)
 * Env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (di mesin worker saja), WHISPER_CPP_BIN + WHISPER_MODEL (opsional),
 *      TRANSCRIBE_PROVIDER, OPENAI_API_KEY (opsional, berbayar), FONTS_DIR, FONT_FILE, VIDEO_PRESET (default veryfast).
 */
import { createClient } from "@supabase/supabase-js";
import { mkdtemp, writeFile, readFile, rm } from "fs/promises";
import { tmpdir, hostname } from "os";
import { join, extname } from "path";
import { analyzeClip, probe, extractWav, thumbnail, ffmpeg } from "../src/lib/video/analyze";
import { transcribe, transcribeEngine } from "../src/lib/video/transcribe";
import { planEdit, edlDuration, type EDL, type ClipInfo, type Script } from "../src/lib/video/plan";
import { buildAss, buildSrt, buildFfmpegArgs } from "../src/lib/video/render-args";
import { validateEdl, pickMusic } from "../src/lib/video/edl";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const WORKER = `${hostname()}-${process.pid}`;
async function q<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
async function download(asset: { storage_path: string | null; url: string | null }, to: string) {
  const src = asset.url ?? (await db.storage.from("assets").createSignedUrl(asset.storage_path!, 3600)).data?.signedUrl;
  if (!src) throw new Error("Tidak bisa membuat tautan unduhan footage");
  const r = await fetch(src); if (!r.ok) throw new Error(`Unduh gagal (${r.status})`);
  await writeFile(to, Buffer.from(await r.arrayBuffer())); return to;
}
async function upload(path: string, local: string, mime: string, clientId: string | null, kind: string, label: string) {
  const { error } = await db.storage.from("assets").upload(path, await readFile(local), { contentType: mime, upsert: true });
  if (error) throw new Error(error.message);
  return (await q<{ id: string }>(db.from("assets").insert({ client_id: clientId, kind, storage_path: path, label, mime, uploaded_by: null }).select("id").single())).id;
}

type Edit = { id: string; client_id: string; slot_id: string; version: number; mode: "auto" | "revise"; edl: EDL | null; note: string | null };
export async function processEdit(e: Edit) {
  const dir = await mkdtemp(join(tmpdir(), "spc-video-")), t0 = Date.now();
  try {
    const slot = await q<{ format: string; pillar: string | null; copy: { hook?: string; script?: Script } | null; copy_status: string }>(db.from("content_calendar").select("format,pillar,copy,copy_status").eq("id", e.slot_id).single());
    const spec = (await q<{ spec: any; version: number } | null>(db.from("creative_specs").select("spec,version").eq("client_id", e.client_id).eq("kind", "client").eq("is_active", true).maybeSingle())); // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!spec) throw new Error("Creative Spec klien belum ada");
    const [kit, client, foot] = await Promise.all([
      q<{ video_grade: Record<string, number> | null; logo_asset_id: string | null } | null>(db.from("brand_profiles").select("video_grade,logo_asset_id").eq("client_id", e.client_id).maybeSingle()),
      q<{ instagram: string | null }>(db.from("clients").select("instagram").eq("id", e.client_id).single()),
      q<{ id: string; role: "a_roll" | "b_roll"; ord: number; assets: { id: string; storage_path: string | null; url: string | null; label: string | null } }[]>(db.from("slot_footage").select("id,role,ord,assets(id,storage_path,url,label)").eq("slot_id", e.slot_id).order("ord"))
    ]);
    if (!foot.length) throw new Error("Footage slot kosong");
    const eng = transcribeEngine(), clips: (ClipInfo & { path: string; fps: number })[] = [];
    const prev = e.mode === "revise" ? await q<{ analysis: { clips: ClipInfo[] } | null }[]>(db.from("video_edits").select("analysis").eq("slot_id", e.slot_id).not("analysis", "is", null).order("version", { ascending: false }).limit(1)) : [];
    for (const f of foot) {
      const path = await download(f.assets, join(dir, `${f.id}${extname(f.assets.label ?? "") || ".mp4"}`));
      const known = prev[0]?.analysis?.clips.find((c) => c.id === f.id);
      if (known) { const p = await probe(path); clips.push({ ...known, path, fps: p.fps, hasAudio: p.hasAudio }); continue; }
      let words = null;
      if (f.role === "a_roll" && eng !== "none") { const p = await probe(path); if (p.hasAudio) words = await transcribe(await extractWav(path, join(dir, `${f.id}.wav`))); }
      clips.push({ ...(await analyzeClip(f.id, f.role, path, words)), path });
      await db.from("slot_footage").update({ probe: { duration: clips[clips.length - 1].duration, width: clips[clips.length - 1].width, height: clips[clips.length - 1].height, hasAudio: clips[clips.length - 1].hasAudio } }).eq("id", f.id);
    }
    // RENCANA: otomatis dari analisis, atau EDL suntingan tim (revisi)
    let edl: EDL, checks: { level: string; msg: string }[] = [];
    if (e.mode === "revise" && e.edl) { const v = validateEdl(e.edl, clips); edl = v.edl; checks = v.checks; }
    else {
      const r = planEdit({ spec: spec.spec, format: slot.format, pillar: slot.pillar, hook: slot.copy?.hook ?? null, script: slot.copy?.script ?? null, clips, clientGrade: (kit?.video_grade ?? {}) as never, handle: client.instagram, note: e.note });
      edl = r.edl; checks = r.checks;
      const tracks = await q<{ id: string; mood: string[]; energy: string; license: string }[]>(db.from("music_tracks").select("id,mood,energy,license").eq("active", true));
      edl.music.track_id = pickMusic(tracks, edl.music);
      if (!edl.music.track_id) checks.push({ level: "warn", msg: "Belum ada musik berlisensi di pustaka — video tanpa musik. Tambahkan lagu di Pengaturan → Musik." });
    }
    if (slot.copy_status !== "approved") checks.push({ level: "warn", msg: "Naskah slot belum disetujui — edit memakai draf naskah." });
    // BAHAN RENDER
    const assPath = join(dir, "cap.ass"); await writeFile(assPath, buildAss(edl));
    const music = edl.music.track_id ? await q<{ assets: { storage_path: string | null; url: string | null } }>(db.from("music_tracks").select("assets(storage_path,url)").eq("id", edl.music.track_id).single()) : null;
    const musicPath = music ? await download(music.assets, join(dir, "music.audio")) : null;
    const logoId = edl.closing.logo_asset_id ?? kit?.logo_asset_id ?? null;
    const logo = logoId ? await q<{ storage_path: string | null; url: string | null; mime: string | null }>(db.from("assets").select("storage_path,url,mime").eq("id", logoId).single()) : null;
    let logoPath = logo ? await download(logo, join(dir, "logo" + (logo.mime?.includes("svg") ? ".svg" : ".png"))) : null;
    if (logoPath?.endsWith(".svg")) { const png = join(dir, "logo.png"); await ffmpeg(["-y", "-loglevel", "error", "-i", logoPath, "-vf", "scale=1200:-1", png]).catch(() => null); logoPath = png; }
    const out = join(dir, "out.mp4");
    await ffmpeg(buildFfmpegArgs(edl, { clips: Object.fromEntries(clips.map((c) => [c.id, { path: c.path, width: c.width, height: c.height, hasAudio: c.hasAudio }])), music: musicPath ? { path: musicPath } : null, logo: logoPath ? { path: logoPath } : null, assPath, fontsDir: process.env.FONTS_DIR ?? null, fontFile: process.env.FONT_FILE ?? null, out, preset: process.env.VIDEO_PRESET || "veryfast" }));
    const thumb = await thumbnail(out, join(dir, "thumb.jpg"), Math.min(0.8, edlDuration(edl) / 2));
    const base = `${e.client_id}/video/${e.slot_id}/v${e.version}`;
    const [vid, th] = await Promise.all([upload(base + ".mp4", out, "video/mp4", e.client_id, "video", `Video slot v${e.version}`), upload(base + ".jpg", thumb, "image/jpeg", e.client_id, "video", `Thumbnail v${e.version}`)]);
    const p = await probe(out);
    await q(db.from("video_edits").update({ status: "review", edl, checks, srt: buildSrt(edl), duration_s: Math.round(p.duration * 100) / 100, output_asset_id: vid, thumb_asset_id: th, analysis: { clips: clips.map(({ path, ...c }) => c) }, engine: { transcribe: e.mode === "revise" ? "dipakai ulang" : eng, render: "ffmpeg", worker: WORKER, seconds: Math.round((Date.now() - t0) / 1000) }, finished_at: new Date().toISOString(), error: null }).eq("id", e.id));
    return { ok: true, duration: p.duration };
  } catch (err) {
    await db.from("video_edits").update({ status: "failed", error: String((err as Error).message).slice(0, 800), finished_at: new Date().toISOString() }).eq("id", e.id);
    return { ok: false, error: (err as Error).message };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

async function main() {
  const once = process.argv.includes("--once");
  console.log(`Worker video ${WORKER} · transkripsi: ${transcribeEngine()}`);
  for (;;) {
    await db.rpc("requeue_stuck_video");
    const rows = await q<Edit[]>(db.rpc("claim_video_edit", { p_worker: WORKER }));
    if (rows.length) { const r = await processEdit(rows[0]); console.log(new Date().toISOString(), rows[0].id, r); continue; }
    if (once) break;
    await new Promise((r) => setTimeout(r, 15000));
  }
}
if (process.argv[1]?.includes("video-worker")) main().catch((e) => { console.error(e); process.exit(1); });
