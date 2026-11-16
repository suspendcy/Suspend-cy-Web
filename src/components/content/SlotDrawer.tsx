"use client";
import { useEffect, useState } from "react";
import type { SlotCopy, Scene } from "@/lib/agents/copywriter";
import { FORMAT_LABEL } from "@/lib/agents/strategy";
import { COPY_LABEL } from "./StrategyPanel";
import { VideoPanel } from "@/components/video/VideoPanel";
type Slot = { id: string; client_id: string; publish_at: string; format: string; pillar: string | null; theme: string | null; objective: string | null; title: string | null; status: string; copy: SlotCopy | null; copy_status: string; copy_version: number; copy_note: string | null };
type Data = { slot: Slot; history: { version: number; engine: string; created_at: string }[]; reviews: { id: string; status: string; round: number; note: string | null; decided_at: string | null }[] };
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const EMPTY: Pick<SlotCopy, "hook" | "caption" | "cta" | "hashtags" | "script" | "frames" | "alt_text" | "notes"> = { hook: "", caption: "", cta: "", hashtags: [], script: null, frames: [], alt_text: "", notes: "" };
const ENG: Record<string, string> = { ai: "AI", template: "template (tanpa AI)", manual: "disunting tim" };

/** Laci slot: jadwal + copy terstruktur (hook, caption, CTA, hashtag, naskah/frame) + lint + putusan review. */
export function SlotDrawer({ slotId, onClose, onChanged }: { slotId: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Data | null>(null), [c, setC] = useState(EMPTY), [dirty, setDirty] = useState(false), [note, setNote] = useState("");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const load = async () => { const j: Data = await api(`/api/slots/${slotId}`, "GET"); setD(j); setC({ ...EMPTY, ...(j.slot.copy ?? {}) }); setDirty(false); };
  useEffect(() => { load().catch((e) => setErr(e.message)); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [slotId]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); await load(); setMsg(ok); onChanged(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const up = (p: Partial<typeof c>) => { setC({ ...c, ...p }); setDirty(true); };
  const sc = (i: number, p: Partial<Scene>) => up({ script: { ...c.script!, scenes: c.script!.scenes.map((x, k) => (k === i ? { ...x, ...p } : x)) } });
  const s = d?.slot, video = s && ["reels", "ads", "story"].includes(s.format), multi = s && ["carousel"].includes(s.format), locked = s?.copy_status === "approved";
  return <div className="drawer-bg" onClick={onClose}><aside className="drawer" role="dialog" aria-modal="true" aria-label="Detail slot" onClick={(e) => e.stopPropagation()}>
    <div className="row sp"><h2 style={{ margin: 0 }}>{s ? `${(FORMAT_LABEL as Record<string, string>)[s.format] ?? s.format} · ${new Date(s.publish_at).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}` : "Memuat…"}</h2>
      <button className="btn ghost" onClick={onClose} aria-label="Tutup">Tutup</button></div>
    {err && <p className="err">{err}</p>}
    {s && <>
      <p className="small mute">Pilar <b>{s.pillar ?? "–"}</b> · tujuan {s.objective ?? "–"}<br />Tema minggu: {s.theme ?? "–"}</p>
      <div className="row sp"><span className={`tag ${COPY_LABEL[s.copy_status]?.[1] ?? ""}`}>{COPY_LABEL[s.copy_status]?.[0]}</span>
        <span className="small mute">{s.copy ? `v${s.copy_version} · ${ENG[s.copy.engine] ?? s.copy.engine}${s.copy.few_shot_ids?.length ? ` · ${s.copy.few_shot_ids.length} contoh tulisan` : " · tanpa contoh tulisan"}` : "belum ditulis"}</span></div>
      {s.copy?.engine === "template" && <p className="sim-note">Draf ini dari template (AI nonaktif). Bagian bertanda [TULIS ULANG] wajib ditulis manusia sebelum dikirim ke review.</p>}
      {s.copy_status === "changes" && s.copy_note && <p className="sim-note">Catatan revisi: {s.copy_note}</p>}
      {!!s.copy?.lint?.length && <ul className="lint">{s.copy.lint.map((l, i) => <li key={i} className={l.level}>{l.level === "error" ? "Wajib dibenahi" : "Cek"}: {l.msg}</li>)}</ul>}
      <fieldset disabled={busy || locked} style={{ border: 0, padding: 0, margin: 0 }}>
        <label htmlFor="c-hook">Hook (3 detik pertama / baris pertama)</label><input id="c-hook" value={c.hook} onChange={(e) => up({ hook: e.target.value })} />
        <label htmlFor="c-cap">Caption</label><textarea id="c-cap" rows={7} value={c.caption} onChange={(e) => up({ caption: e.target.value })} />
        <div className="grid g2"><div><label htmlFor="c-cta">CTA</label><input id="c-cta" value={c.cta} onChange={(e) => up({ cta: e.target.value })} /></div>
          <div><label htmlFor="c-tag">Hashtag (maks 5, pisahkan spasi)</label><input id="c-tag" value={c.hashtags.join(" ")} onChange={(e) => up({ hashtags: e.target.value.split(/\s+/).filter(Boolean) })} /></div></div>
        {video && <><h3 style={{ marginTop: 16 }}>Naskah video {c.script ? `· ${c.script.duration_s} detik` : ""}</h3>
          {c.script ? <>{c.script.scenes.map((x, i) => <div key={i} className="scene"><b className="small">{x.t}</b>
            <input aria-label={`Visual adegan ${i + 1}`} placeholder="Visual" value={x.visual} onChange={(e) => sc(i, { visual: e.target.value })} />
            <input aria-label={`Voice-over adegan ${i + 1}`} placeholder="Voice-over" value={x.voiceover} onChange={(e) => sc(i, { voiceover: e.target.value })} />
            <input aria-label={`Teks layar adegan ${i + 1}`} placeholder="Teks di layar" value={x.on_screen} onChange={(e) => sc(i, { on_screen: e.target.value })} /></div>)}
            <p className="small mute">Penutup: {c.script.closing}</p></> : <p className="mute small">Belum ada naskah. Jalankan Copywriter.</p>}</>}
        {multi && <><h3 style={{ marginTop: 16 }}>Isi slide</h3>{c.frames.map((f, i) => <div key={i} className="grid g2" style={{ marginBottom: 6 }}>
          <input aria-label={`Judul slide ${i + 1}`} value={f.h} onChange={(e) => up({ frames: c.frames.map((x, k) => (k === i ? { ...x, h: e.target.value } : x)) })} />
          <input aria-label={`Sub slide ${i + 1}`} value={f.sub} onChange={(e) => up({ frames: c.frames.map((x, k) => (k === i ? { ...x, sub: e.target.value } : x)) })} /></div>)}</>}
        <label htmlFor="c-alt">Alt text</label><input id="c-alt" value={c.alt_text} onChange={(e) => up({ alt_text: e.target.value })} />
        <label htmlFor="c-notes">Catatan untuk desainer/editor</label><textarea id="c-notes" rows={2} value={c.notes} onChange={(e) => up({ notes: e.target.value })} />
      </fieldset>
      {msg && <p className="tag ok" role="status">{msg}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        {!locked && <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/slots/${slotId}/copy`, "POST", { note: s.copy_note ?? undefined }), "Copywriter selesai menulis. Draf masuk antrean review.")}>{s.copy ? "Tulis ulang dengan Copywriter" : "Tulis dengan Copywriter"}</button>}
        {!locked && <button className="btn ghost" disabled={busy || !dirty} onClick={() => run(() => api(`/api/slots/${slotId}/copy`, "PUT", { copy: c, submit: false }), "Draf tersimpan")}>Simpan draf</button>}
        {!locked && <button className="btn" disabled={busy || !c.caption.trim()} onClick={() => run(() => api(`/api/slots/${slotId}/copy`, "PUT", { copy: c, submit: true }), "Tersimpan & masuk antrean review")}>Simpan & kirim ke review</button>}
      </div>
      {s.copy_status === "review" && <div className="card" style={{ marginTop: 12 }}><h3>Putusan review</h3>
        <label htmlFor="c-rn">Catatan (wajib bila minta revisi)</label><textarea id="c-rn" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: hook terlalu umum, sebut nama menu & harganya." />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" disabled={busy || dirty} onClick={() => run(() => api(`/api/slots/${slotId}/review`, "POST", { decision: "approved", note }), "Copy disetujui. Slot siap diproduksi.")}>Setujui</button>
          <button className="btn ghost" disabled={busy || note.trim().length < 5} onClick={() => run(() => api(`/api/slots/${slotId}/review`, "POST", { decision: "changes_requested", note }), "Dikembalikan untuk revisi")}>Minta revisi</button>
          <button className="btn ghost" disabled={busy || note.trim().length < 5} onClick={() => run(() => api(`/api/slots/${slotId}/review`, "POST", { decision: "changes_requested", note, rewrite: true }), "Copywriter menulis ulang dengan catatan ini")}>Revisi oleh Copywriter</button>
        </div>{dirty && <p className="hint">Simpan suntingan dulu sebelum menyetujui.</p>}</div>}
      {locked && <p className="hint">Copy sudah disetujui dan dikunci. Agen tidak bisa menimpanya.</p>}
      {video && <VideoPanel slotId={slotId} />}
      {!!d!.history.length && <details style={{ marginTop: 12 }}><summary className="small">Riwayat ({d!.history.length} versi)</summary><ul className="small mute">{d!.history.map((h) => <li key={h.version}>v{h.version} · {ENG[h.engine] ?? h.engine} · {new Date(h.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</li>)}
        {d!.reviews.filter((r) => r.decided_at).map((r) => <li key={r.id}>Review ronde {r.round}: {r.status === "approved" ? "disetujui" : "minta revisi"}{r.note ? ` — ${r.note}` : ""}</li>)}</ul></details>}
    </>}
  </aside></div>;
}
