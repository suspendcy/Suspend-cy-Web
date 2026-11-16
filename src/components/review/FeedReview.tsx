"use client";
import { useEffect, useState } from "react";
type Slot = { id: string; publish_at: string | null; format: string; pillar: string | null; theme: string | null; status: string; copy: { hook: string; caption: string; cta: string; hashtags: string[] }; frames: { frame: number; svg: string; width: number; height: number }[]; video: { version: number; status: string; url: string | null; duration_s: number | null } | null };
type Gate = { id: string; gate: string; status: string; round: number; round_limit: number; note: string | null; extra: boolean; extra_confirmed: boolean | null; decided_at: string | null; created_at: string };
type Item = { id: string; gate_id: string; slot_id: string | null; target: string; note: string; routed_at: string | null; resolved_at: string | null };
type Data = { gate: Gate & { period: string; client_id: string }; history: Gate[]; items: Item[]; slots: Slot[]; strategy: { pillars: { name: string; share: number }[]; weeks: { week: number; theme: string }[] } };
const FMT: Record<string, string> = { feed: "Foto", carousel: "Carousel", reels: "Reels", ads: "Ads" };
const TARGET: Record<string, string> = { copy: "Teks/caption", design: "Desain", video: "Video", umum: "Umum" };
const GS: Record<string, string> = { pending: "menunggu", approved: "disetujui", changes_requested: "minta revisi", rejected: "ditolak" };
/** Label bahasa Inggris untuk mode klien (portal). Mode internal tetap bahasa Indonesia. */
const FMT_EN: Record<string, string> = { feed: "Image", carousel: "Carousel", reels: "Reels", ads: "Ads" };
const TARGET_EN: Record<string, string> = { copy: "Copy/caption", design: "Design", video: "Video", umum: "General" };
const GS_EN: Record<string, string> = { pending: "awaiting review", approved: "approved", changes_requested: "changes requested", rejected: "rejected" };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }

/** Tinjau feed satu periode, per konten. mode "internal" = Gerbang 1 (setujui/revisi/tolak), "client" = Gerbang 2 (setujui/minta revisi). */
export function FeedReview({ gateId, mode, onDone }: { gateId: string; mode: "internal" | "client"; onDone?: () => void }) {
  const [d, setD] = useState<Data | null>(null), [notes, setNotes] = useState<Record<string, { target: string; note: string }>>({}), [general, setGeneral] = useState(""), [open, setOpen] = useState<string | null>(null);
  const en = mode === "client", F = en ? FMT_EN : FMT, T = en ? TARGET_EN : TARGET, G = en ? GS_EN : GS, loc = en ? "en-GB" : "id-ID";
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { api(`/api/review-gates/${gateId}`).then(setD).catch((e) => setErr(e.message)); }, [gateId]);
  if (!d) return <div className="card">{err ? <p className="err">{err}</p> : <p className="mute">{mode === "client" ? "Loading…" : "Memuat…"}</p>}</div>;
  const g = d.gate, pending = g.status === "pending", over = mode === "client" && g.round > g.round_limit;
  const filled = Object.entries(notes).filter(([, v]) => v.note.trim().length >= 3);
  const send = async (decision: string) => { setBusy(true); setErr(null); try {
    const r = await api(`/api/review-gates/${gateId}/feed`, "POST", { decision, note: general, items: filled.map(([slot_id, v]) => ({ slot_id: slot_id === "_" ? null : slot_id, target: v.target, note: v.note })) });
    setMsg(decision === "approved" ? (en ? "Thank you! The feed is approved and our team is moving into production." : "Lolos Gerbang 1. Feed dikirim ke klien.") : decision === "rejected" ? "Feed ditolak; agen menulis ulang semua slot." : r.extra ? (en ? "Notes sent. As your included revisions have been used, our team will contact you before proceeding." : "Catatan terkirim. Karena jatah revisi sudah terpakai, tim menghubungi Anda dulu sebelum mengerjakan.") : (en ? "Notes sent to our team." : "Catatan terkirim ke agen/tim terkait."));
    setD({ ...d, gate: { ...g, status: decision } }); onDone?.(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const slotItems = (id: string) => d.items.filter((i) => i.slot_id === id);
  return <div className="fr">
    <div className="row sp"><div><h2 style={{ margin: 0 }}>Feed {new Date(g.period + "-01").toLocaleDateString(loc, { month: "long", year: "numeric" })}</h2>
      <p className="mute small" style={{ margin: 0 }}>{en ? `Revision ${Math.min(g.round, g.round_limit)} of ${g.round_limit} (included in package)` : `Gerbang 1 · ronde ${g.round}`} · {d.slots.length} {en ? "posts" : "konten"} · status: {G[g.status] ?? g.status}</p></div>
      {mode === "internal" && <div className="small mute">{d.strategy.pillars.map((p) => `${p.name} ${p.share}%`).join(" · ")}</div>}</div>
    {over && pending && <p className="sim-note">The revisions included in your package have been used. You can still send notes; our team will contact you about additional revisions before proceeding.</p>}
    <div className="fr-grid">{d.slots.map((s) => { const n = notes[s.id], f0 = s.frames[0], prev = slotItems(s.id);
      return <article key={s.id} className={`fr-card${n?.note ? " has-note" : ""}`}>
        <button type="button" className="fr-thumb" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id} aria-label={`${en ? "View details" : "Lihat detail"} ${F[s.format] ?? s.format} ${s.pillar ?? ""}`}>
          {f0 ? <span dangerouslySetInnerHTML={{ __html: f0.svg }} /> : <span className="fr-ph">{en ? "No design yet" : "Belum ada desain"}</span>}
          <i>{F[s.format] ?? s.format}{s.frames.length > 1 ? ` · ${s.frames.length} slide` : ""}{s.video ? " · video" : ""}</i></button>
        <div className="fr-meta small"><b>{s.publish_at ? new Date(s.publish_at).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" }) : ""}</b> · {s.pillar}<br /><span className="mute">{s.copy.hook}</span></div>
        {open === s.id && <div className="fr-detail">
          {s.frames.length > 1 && <div className="fr-frames">{s.frames.slice(1).map((fr) => <span key={fr.frame} dangerouslySetInnerHTML={{ __html: fr.svg }} />)}</div>}
          {s.video?.url && <video src={s.video.url} controls playsInline preload="metadata" />}
          <p className="small" style={{ whiteSpace: "pre-wrap" }}>{s.copy.caption}{s.copy.cta ? `\n\n${s.copy.cta}` : ""}{s.copy.hashtags.length ? `\n\n${s.copy.hashtags.join(" ")}` : ""}</p>
          {!!prev.length && <ul className="small mute">{prev.map((i) => <li key={i.id}>{T[i.target]}: {i.note}{i.resolved_at ? " ✓" : i.routed_at ? (en ? " (in progress)" : " (dikerjakan)") : ""}</li>)}</ul>}
        </div>}
        {pending && <div className="fr-note">
          <select aria-label={en ? "Part to revise" : "Bagian yang direvisi"} value={n?.target ?? "copy"} onChange={(e) => setNotes({ ...notes, [s.id]: { target: e.target.value, note: n?.note ?? "" } })}>
            {(mode === "client" ? ["copy", "design", "video"] : ["copy", "design", "video"]).filter((t) => t !== "video" || s.video || s.format === "reels" || s.format === "ads").map((t) => <option key={t} value={t}>{T[t]}</option>)}</select>
          <input aria-label={`${en ? "Notes for" : "Catatan untuk konten"} ${s.pillar ?? ""}`} placeholder={en ? "Notes for this post (optional)" : "Catatan untuk konten ini (opsional)"} value={n?.note ?? ""} onChange={(e) => setNotes({ ...notes, [s.id]: { target: n?.target ?? "copy", note: e.target.value } })} /></div>}
      </article>; })}</div>
    {pending && <div className="card" style={{ marginTop: 14 }}>
      <label htmlFor="fr-gen">{en ? "General notes (optional)" : "Catatan umum / alasan"}</label>
      <textarea id="fr-gen" rows={2} value={general} onChange={(e) => setGeneral(e.target.value)} placeholder={en ? "Example: we like it overall, please make the colours a little brighter." : "Wajib bila menolak; untuk revisi boleh per konten saja."} />
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" disabled={busy || filled.length > 0} onClick={() => send("approved")} title={filled.length ? (en ? "You have revision notes; send them as a revision request" : "Ada catatan revisi; kirim sebagai revisi") : undefined}>{en ? "Approve all" : "Setujui & kirim ke klien"}</button>
        <button className="btn ghost" disabled={busy || (!filled.length && general.trim().length < 5)} onClick={() => send("changes_requested")}>{en ? `Request changes (${filled.length} posts)` : `Revisi ke agen (${filled.length})`}</button>
        {mode === "internal" && <button className="btn ghost danger" disabled={busy || general.trim().length < 5} onClick={() => send("rejected")}>Tolak & tulis ulang semua</button>}
      </div>{filled.length > 0 && <p className="hint">{en ? `There are ${filled.length} post notes. Remove them if you want to approve.` : `Ada ${filled.length} catatan per konten. Hapus catatannya bila ingin menyetujui.`}</p>}</div>}
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    <details style={{ marginTop: 12 }}><summary className="small">{en ? `Revision history (${d.history.length} rounds)` : `Riwayat revisi (${d.history.length} ronde)`}</summary><ol className="small">{d.history.map((h) => <li key={h.id}>
      {h.gate === "internal_qc" ? (en ? "Internal review" : "Gerbang 1 (internal)") : (en ? "Your review" : "Gerbang 2 (klien)")} {en ? "round" : "ronde"} {h.round}{h.gate === "client_review" ? `/${h.round_limit}` : ""}: <b>{G[h.status]}</b>{h.extra ? (en ? ` · additional revision${h.extra_confirmed ? " (confirmed)" : " (awaiting confirmation)"}` : ` · revisi tambahan${h.extra_confirmed ? " (dikonfirmasi)" : " (menunggu konfirmasi)"}`) : ""}{h.decided_at ? ` · ${new Date(h.decided_at).toLocaleString(loc, { timeZone: "Asia/Jakarta" })}` : ""}
      {h.note ? <div className="mute">“{h.note}”</div> : null}
      {d.items.filter((i) => i.gate_id === h.id).map((i) => <div key={i.id} className="mute">– {T[i.target] ?? i.target}{i.slot_id ? ` (${d.slots.find((s) => s.id === i.slot_id)?.pillar ?? (en ? "post" : "konten")})` : ""}: {i.note}</div>)}</li>)}</ol></details>
  </div>;
}
