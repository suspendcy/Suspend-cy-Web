"use client";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { EDL, Seg } from "@/lib/video/plan";
import { edlDuration } from "@/lib/video/plan";
import { GRADE_PRESETS, describeGrade } from "@/lib/video/grade";
type Foot = { id: string; role: string; ord: number; probe: { duration?: number; width?: number; height?: number; hasAudio?: boolean } | null; src: string | null; assets: { id: string; label: string | null; size_bytes: number | null } };
type Edit = { id: string; version: number; status: string; mode: string; edl: (EDL & { captions_manual?: boolean }) | null; checks: { level: string; msg: string }[]; engine: { transcribe?: string; seconds?: number; worker?: string }; video_url: string | null; thumb_url: string | null; srt: string | null; duration_s: number | null; note: string | null; error: string | null; created_at: string; finished_at: string | null };
type Track = { id: string; title: string; artist: string | null; mood: string[]; energy: string; license: string };
type Data = { client_id: string; footage: Foot[]; edits: Edit[]; music: Track[]; worker: { finished_at: string; worker: string } | null };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const ST: Record<string, [string, string]> = { queued: ["Antre di worker", "warn"], processing: ["Sedang diedit", "warn"], review: ["Menunggu review", "warn"], changes: ["Perlu revisi", "bad"], approved: ["Disetujui", "ok"], failed: ["Gagal", "bad"] };
const TR: Record<string, string> = { "whisper.cpp": "Whisper (lokal)", "openai-whisper": "Whisper API", none: "tanpa transkripsi — caption dari naskah", "dipakai ulang": "transkrip versi sebelumnya" };
const sec = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, "0")}`;

/** Agent Editor/Videographer per slot: unggah footage → edit otomatis (worker) → review → revisi lewat EDL → render ulang. */
export function VideoPanel({ slotId }: { slotId: string }) {
  const [d, setD] = useState<Data | null>(null), [v, setV] = useState<number | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const [edl, setEdl] = useState<(EDL & { captions_manual?: boolean }) | null>(null), [dirty, setDirty] = useState(false), [note, setNote] = useState(""), [role, setRole] = useState("a_roll"), [prog, setProg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = async () => { const j: Data = await api(`/api/slots/${slotId}/video`); setD(j); setV((cur) => (cur && j.edits.some((e) => e.version === cur) ? cur : j.edits[0]?.version ?? null)); return j; };
  useEffect(() => { load().catch((e) => setErr(e.message)); }, [slotId]); // eslint-disable-line
  const cur = d?.edits.find((e) => e.version === v) ?? null;
  useEffect(() => { setEdl(cur?.edl ? JSON.parse(JSON.stringify(cur.edl)) : null); setDirty(false); }, [cur?.id]); // eslint-disable-line
  const pending = d?.edits.some((e) => e.status === "queued" || e.status === "processing");
  useEffect(() => { if (!pending) return; const t = setInterval(() => load().catch(() => null), 10000); return () => clearInterval(t); }, [pending]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); await load(); setMsg(ok); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  async function upload(files: FileList | null) {
    if (!files?.length || !d) return; setBusy(true); setErr(null);
    try {
      for (const [i, f] of Array.from(files).entries()) {
        if (!f.type.startsWith("video/")) throw new Error(`${f.name} bukan video`);
        setProg(`Mengunggah ${i + 1}/${files.length}: ${f.name}`);
        const u = await api(`/api/clients/${d.client_id}/assets`, "POST", { mode: "upload-url", kind: "footage", filename: f.name, size: f.size, mime: f.type });
        const { error } = await supabaseBrowser().storage.from("assets").uploadToSignedUrl(u.path, u.token, f, { contentType: f.type });
        if (error) throw new Error(`${f.name} gagal diunggah: ${error.message}`);
        const a = await api(`/api/clients/${d.client_id}/assets`, "POST", { mode: "register", kind: "footage", storage_path: u.path, label: f.name, mime: f.type, size: f.size });
        await api(`/api/slots/${slotId}/footage`, "POST", { asset_id: a.id, role });
      }
      setProg(null); await load(); setMsg("Footage terunggah. Agent Editor mulai otomatis 3 menit setelah unggahan terakhir, atau tekan “Proses sekarang”.");
    } catch (e) { setErr((e as Error).message); setProg(null); }
    setBusy(false); if (fileRef.current) fileRef.current.value = "";
  }
  const up = (fn: (e: EDL & { captions_manual?: boolean }) => void) => { if (!edl) return; const x = JSON.parse(JSON.stringify(edl)); fn(x); setEdl(x); setDirty(true); };
  const seg = (i: number, p: Partial<Seg> & { vin?: number; vout?: number }) => up((x) => { const s = x.segments[i]; if (p.vin != null) { const dlt = p.vin - s.v.in; s.v.in = p.vin; if (s.a && s.a.clip === s.v.clip) s.a.in = Math.max(0, s.a.in + dlt); } if (p.vout != null) { const dlt = p.vout - s.v.out; s.v.out = p.vout; if (s.a && s.a.clip === s.v.clip) s.a.out += dlt; } if (p.zoom != null) s.zoom = p.zoom; if (p.x != null) s.x = p.x; });
  const label = (clip: string) => { const f = d?.footage.find((x) => x.id === clip); return f ? `${f.role === "b_roll" ? "B" : "A"}${f.ord + 1} · ${(f.assets.label ?? "footage").slice(0, 18)}` : "footage dihapus"; };
  if (!d) return <div className="card" style={{ marginTop: 12 }}><h3>Video</h3>{err ? <p className="err">{err}</p> : <p className="mute small">Memuat…</p>}</div>;
  const total = edl ? edlDuration(edl) : 0;
  return <div className="card vp" style={{ marginTop: 12 }}>
    <div className="row sp"><h3 style={{ margin: 0 }}>Video · Agent Editor</h3>
      <span className="small mute">{d.worker ? `Worker terakhir aktif ${new Date(d.worker.finished_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}` : "Worker video belum pernah berjalan"}</span></div>
    {!d.worker && <p className="sim-note">Edit dikerjakan worker ffmpeg di komputer studio/VPS (scripts/video-worker.ts). Selama worker belum dijalankan, permintaan edit menunggu di antrean.</p>}
    <h4>Footage ({d.footage.length})</h4>
    {d.footage.length ? <ul className="vp-foot">{d.footage.map((f) => <li key={f.id}>
      {f.src ? <video src={f.src} muted playsInline preload="metadata" /> : <span className="vp-ph">tautan</span>}
      <div className="small"><b>{f.assets.label}</b><br /><span className="mute">{f.probe?.duration ? `${sec(f.probe.duration)} · ${f.probe.width}×${f.probe.height}${f.probe.hasAudio ? " · ada suara" : " · tanpa suara"}` : "belum dianalisis"}</span></div>
      <select aria-label="Peran footage" value={f.role} onChange={(e) => run(() => api(`/api/footage/${f.id}`, "PATCH", { role: e.target.value }), "Peran footage diubah")}><option value="a_roll">A-roll (ucapan/talent)</option><option value="b_roll">B-roll (visual pendukung)</option></select>
      <button className="btn ghost" style={{ padding: "2px 10px" }} aria-label={`Lepas ${f.assets.label}`} onClick={() => run(() => api(`/api/footage/${f.id}`, "DELETE"), "Footage dilepas dari slot")}>✕</button></li>)}</ul>
      : <p className="mute small">Belum ada footage. Unggah rekaman mentah; A-roll = bagian berbicara, B-roll = visual pendukung.</p>}
    <div className="row" style={{ margin: "6px 0 10px" }}>
      <select aria-label="Peran unggahan" value={role} onChange={(e) => setRole(e.target.value)} style={{ width: "auto" }}><option value="a_roll">Unggah sebagai A-roll</option><option value="b_roll">Unggah sebagai B-roll</option></select>
      <input ref={fileRef} type="file" accept="video/*" multiple aria-label="Pilih footage" onChange={(e) => upload(e.target.files)} disabled={busy} style={{ width: "auto" }} />
      <button className="btn" disabled={busy || !d.footage.length || pending} onClick={() => run(() => api(`/api/slots/${slotId}/video`, "POST", {}), "Masuk antrean worker. Hasil muncul di sini (halaman memperbarui sendiri).")}>{d.edits.length ? "Proses ulang otomatis" : "Proses sekarang"}</button>
    </div>
    {prog && <p className="small" role="status">{prog}</p>}
    <p className="hint">Maks 50 MB per file (Supabase gratis). Rekaman lebih besar: kompres dulu atau tempel tautan Drive di aset klien.</p>
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    {!!d.edits.length && <>
      <div className="row sp" style={{ marginTop: 12 }}><h4 style={{ margin: 0 }}>Hasil edit</h4>
        <select aria-label="Versi" value={v ?? ""} onChange={(e) => setV(Number(e.target.value))} style={{ width: "auto" }}>{d.edits.map((e) => <option key={e.id} value={e.version}>Versi {e.version} · {ST[e.status]?.[0]}{e.mode === "revise" ? " · revisi" : ""}</option>)}</select></div>
      {cur && <>
        <p className="small"><span className={`tag ${ST[cur.status]?.[1] ?? ""}`}>{ST[cur.status]?.[0]}</span> {cur.duration_s ? `· ${sec(cur.duration_s)}` : ""} {cur.engine.transcribe ? `· ${TR[cur.engine.transcribe] ?? cur.engine.transcribe}` : ""} {cur.engine.seconds ? `· dirender ${cur.engine.seconds} dtk` : ""}</p>
        {cur.status === "failed" && <p className="err">Gagal: {cur.error}</p>}
        {(cur.status === "queued" || cur.status === "processing") && <p className="mute small">Worker sedang {cur.status === "queued" ? "mengantre" : "mengedit: transkripsi, deteksi adegan & jeda, potong, caption, reframe 9:16, musik, grading"}…</p>}
        {cur.video_url && <div className="vp-player"><video src={cur.video_url} poster={cur.thumb_url ?? undefined} controls playsInline preload="metadata" /><div className="small">
          {cur.srt && <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(cur.srt)}`} download={`caption-v${cur.version}.srt`}>Unduh caption .srt</a>}
          {cur.edl && <p className="mute">{describeGrade(cur.edl.grade)}</p>}
          {!!cur.edl?.notes.length && <ul className="mute">{cur.edl.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}</div></div>}
        {!!cur.checks.length && <ul className="lint">{cur.checks.map((c, i) => <li key={i} className={c.level}>{c.level === "error" ? "Wajib dibenahi" : "Cek"}: {c.msg}</li>)}</ul>}
        {cur.note && <p className="sim-note">Catatan revisi: {cur.note}</p>}
        {cur.status === "review" && <div className="row" style={{ margin: "8px 0" }}>
          <input aria-label="Catatan review" placeholder="Catatan (wajib bila minta revisi)…" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          <button className="btn" disabled={busy} onClick={() => run(() => api(`/api/videos/${cur.id}/decision`, "POST", { decision: "approved", note }), "Video disetujui")}>Setujui</button>
          <button className="btn ghost" disabled={busy || note.trim().length < 5} onClick={() => run(() => api(`/api/videos/${cur.id}/decision`, "POST", { decision: "changes", note }), "Dicatat. Sunting potongan di bawah lalu render ulang.")}>Minta revisi</button></div>}
        {edl && cur.status !== "queued" && cur.status !== "processing" && <details className="vp-edl" open={cur.status === "changes"}><summary><b>Revisi: sunting potongan ({edl.segments.length}) · {total.toFixed(1)} dtk / maks {edl.target.max_s} dtk</b></summary>
          <div className="tbl"><table><thead><tr><th>#</th><th>Peran</th><th>Footage</th><th>Masuk</th><th>Keluar</th><th>Zoom</th><th>Posisi</th><th /></tr></thead><tbody>
            {edl.segments.map((s, i) => <tr key={i}><td>{i + 1}</td><td className="small">{s.role}{s.a && s.a.clip !== s.v.clip ? " (suara A-roll)" : ""}</td><td className="small" title={s.label}>{label(s.v.clip)}</td>
              <td><input type="number" step={0.05} min={0} value={s.v.in} aria-label={`Masuk potongan ${i + 1}`} onChange={(e) => seg(i, { vin: Number(e.target.value) })} style={{ width: 80 }} /></td>
              <td><input type="number" step={0.05} min={0} value={s.v.out} aria-label={`Keluar potongan ${i + 1}`} onChange={(e) => seg(i, { vout: Number(e.target.value) })} style={{ width: 80 }} /></td>
              <td><select value={s.zoom} style={{ width: "auto", minWidth: 76 }} aria-label={`Zoom potongan ${i + 1}`} onChange={(e) => seg(i, { zoom: Number(e.target.value) })}>{[1, 1.12, 1.25, 1.4].map((z) => <option key={z} value={z}>{Math.round(z * 100)}%</option>)}</select></td>
              <td><input type="range" min={0} max={1} step={0.05} value={s.x} aria-label={`Geser reframe potongan ${i + 1}`} onChange={(e) => seg(i, { x: Number(e.target.value) })} /></td>
              <td className="row" style={{ gap: 2, flexWrap: "nowrap" }}><button className="btn ghost vp-mini" disabled={i === 0} aria-label="Naikkan" onClick={() => up((x) => { [x.segments[i - 1], x.segments[i]] = [x.segments[i], x.segments[i - 1]]; })}>↑</button>
                <button className="btn ghost vp-mini" aria-label="Hapus potongan" disabled={edl.segments.length < 2} onClick={() => up((x) => { x.segments.splice(i, 1); })}>✕</button></td></tr>)}
          </tbody></table></div>
          <h4>Caption {edl.captions.some((c) => c.est) ? "(perkiraan — cek waktunya)" : ""}</h4>
          {edl.hook_text && <label className="small">Teks hook (0–{edl.hook_text.e} dtk, maks 7 kata)<input value={edl.hook_text.text} onChange={(e) => up((x) => { x.hook_text!.text = e.target.value.split(/\s+/).slice(0, 7).join(" "); })} /></label>}
          <div className="vp-caps">{edl.captions.map((c, i) => <div key={i} className="row" style={{ gap: 6, flexWrap: "nowrap" }}><span className="small mute" style={{ minWidth: 92 }}>{c.s.toFixed(1)}–{c.e.toFixed(1)}</span>
            <input value={c.text} aria-label={`Caption ${i + 1}`} onChange={(e) => up((x) => { x.captions[i].text = e.target.value; x.captions_manual = true; })} /></div>)}</div>
          {edl.captions_manual && <p className="hint">Caption disunting manual: tidak dipetakan ulang otomatis saat potongan berubah.</p>}
          <div className="grid g2" style={{ marginTop: 10 }}>
            <div><h4>Musik</h4><select aria-label="Musik" value={edl.music.track_id ?? ""} onChange={(e) => up((x) => { x.music.track_id = e.target.value || null; })}><option value="">Tanpa musik</option>{d.music.map((t) => <option key={t.id} value={t.id}>{t.title}{t.artist ? ` — ${t.artist}` : ""} · {t.energy}</option>)}</select>
              <label className="small">Volume musik {edl.music.gain_db} dB<input type="range" min={-30} max={0} step={1} value={edl.music.gain_db} onChange={(e) => up((x) => { x.music.gain_db = Number(e.target.value); })} /></label>
              {!d.music.length && <p className="hint">Pustaka musik kosong. Owner menambahkan lagu berlisensi di Pengaturan → Musik.</p>}</div>
            <div><h4>Grading</h4><select aria-label="Preset grading" value={edl.grade.preset} onChange={(e) => up((x) => { x.grade.preset = e.target.value; })}>{GRADE_PRESETS.map((p) => <option key={p}>{p}</option>)}</select>
              {(["exposure", "contrast", "saturation", "temperature"] as const).map((k) => <label key={k} className="small">{{ exposure: "Eksposur", contrast: "Kontras", saturation: "Saturasi", temperature: "Suhu" }[k]} {edl.grade[k]}<input type="range" min={-20} max={k === "saturation" ? 15 : 20} value={edl.grade[k]} onChange={(e) => up((x) => { x.grade[k] = Number(e.target.value); })} /></label>)}
              <label className="small">Kekuatan {Math.round(edl.grade.strength * 100)}%<input type="range" min={0} max={1} step={0.05} value={edl.grade.strength} onChange={(e) => up((x) => { x.grade.strength = Number(e.target.value); })} /></label>
              <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/clients/${d.client_id}/video-grade`, "PUT", { preset: edl.grade.preset, exposure: edl.grade.exposure, contrast: edl.grade.contrast, saturation: edl.grade.saturation, temperature: edl.grade.temperature, tint: edl.grade.tint, strength: edl.grade.strength }), "Grading disimpan untuk semua video klien ini")}>Simpan sebagai grading klien</button></div>
          </div>
          <label className="small">Durasi closing logo {edl.closing.duration} dtk<input type="range" min={1.5} max={2.5} step={0.1} value={edl.closing.duration} onChange={(e) => up((x) => { x.closing.duration = Number(e.target.value); })} /></label>
          <label className="small" htmlFor="vp-rn">Catatan untuk versi baru</label><input id="vp-rn" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: hook dipercepat, potongan 4 dihapus." />
          <div className="row" style={{ marginTop: 8 }}><button className="btn" disabled={busy || !dirty || !!pending} onClick={() => run(() => api(`/api/slots/${slotId}/video`, "POST", { edl, note: note || "Revisi dari editor" }), "Revisi masuk antrean worker sebagai versi baru")}>Render ulang sebagai versi baru</button>
            {dirty && <button className="btn ghost" onClick={() => { setEdl(cur.edl ? JSON.parse(JSON.stringify(cur.edl)) : null); setDirty(false); }}>Batalkan suntingan</button>}</div>
        </details>}
      </>}
    </>}
  </div>;
}
