"use client";
import { useEffect, useState } from "react";
import { FeedReview } from "./FeedReview";
type Gate = { id: string; client_id: string; target_type: string; target_id: string; gate: string; status: string; round: number; round_limit: number; period: string; note: string | null; extra: boolean; extra_confirmed: boolean | null; created_at: string; clients: { name: string } | { name: string }[] | null };
type Strat = { id: string; client_id: string; period: string; status: string; engine: string; revision_note: string | null; plan: { pillars: { name: string; share: number }[]; weeks: { week: number; theme: string }[]; slots: unknown[]; rationale: string[] }; clients: { name: string } | { name: string }[] | null };
type Feed = { strategy_id: string; total: number; copy_ok: number; designed: number; ready: boolean };
type Board = { gates: Gate[]; strategies: Strat[]; feeds: Feed[]; items: { gate_id: string; note: string; target: string }[] };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const nm = (c: Gate["clients"]) => (Array.isArray(c) ? c[0] : c)?.name ?? "";

/** Gerbang 1 di Kalender: strategi & feed per klien/bulan, lalu status Gerbang 2 (klien). */
export function ReviewBoard({ clientId, month, isOwner }: { clientId: string; month: string; isOwner: boolean }) {
  const [b, setB] = useState<Board | null>(null), [note, setNote] = useState<Record<string, string>>({}), [feed, setFeed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const load = () => api(`/api/review/board?${new URLSearchParams({ ...(clientId ? { client: clientId } : {}), period: month })}`).then(setB).catch((e) => setErr(e.message));
  useEffect(() => { setB(null); load(); }, [clientId, month]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); setMsg(ok); await load(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  if (!b) return null;
  const pend = (t: string, id: string, gate = "internal_qc") => b.gates.find((g) => g.target_type === t && g.target_id === id && g.gate === gate && g.status === "pending");
  const cards = b.strategies.map((s) => {
    const sg = pend("strategy", s.id), fs = b.feeds.find((f) => f.strategy_id === s.id), fg = pend("feed", s.id), cg = pend("feed", s.id, "client_review");
    const lastClient = b.gates.find((g) => g.target_type === "feed" && g.target_id === s.id && g.gate === "client_review");
    const extra = b.gates.find((g) => g.target_id === s.id && g.extra && g.extra_confirmed == null);
    return <div key={s.id} className="card rb">
      <div className="row sp"><b>{nm(s.clients)} · {s.period}</b><span className="small mute">{b.gates.filter((g) => g.target_id === s.id).length} keputusan tercatat</span></div>
      <div className="rb-steps">
        <span className={`rb-step ${s.status === "approved" ? "ok" : sg ? "now" : s.status === "rejected" ? "bad" : ""}`}>1 · Strategi</span>
        <span className={`rb-step ${lastClient || fg ? "ok" : fs?.ready ? "now" : ""}`}>1 · Feed</span>
        <span className={`rb-step ${lastClient?.status === "approved" ? "ok" : cg ? "now" : extra ? "bad" : ""}`}>2 · Klien</span>
      </div>
      {sg && <div className="rb-box"><b>Strategi menunggu Gerbang 1 (ronde {sg.round})</b>
        <p className="small">{s.plan.pillars.map((p) => `${p.name} ${p.share}%`).join(" · ")} · {s.plan.slots.length} slot · {s.engine === "ai" ? "AI" : s.engine === "manual" ? "disunting" : "aturan"}</p>
        <ol className="small" style={{ margin: "4px 0 8px", paddingLeft: 18 }}>{s.plan.weeks.map((w) => <li key={w.week}>{w.theme}</li>)}</ol>
        {s.revision_note && <p className="sim-note">Catatan revisi sebelumnya: {s.revision_note}</p>}
        <input aria-label="Catatan strategi" placeholder="Catatan (wajib untuk revisi/tolak)" value={note[s.id] ?? ""} onChange={(e) => setNote({ ...note, [s.id]: e.target.value })} />
        <div className="row" style={{ marginTop: 6 }}>
          <button className="btn" disabled={busy} onClick={() => run(() => api(`/api/strategies/${s.id}/review`, "POST", { decision: "approved" }), "Strategi disetujui; slot masuk Kalender")}>Setujui</button>
          <button className="btn ghost" disabled={busy || (note[s.id] ?? "").trim().length < 5} onClick={() => run(() => api(`/api/strategies/${s.id}/review`, "POST", { decision: "changes_requested", note: note[s.id] }), "Dikembalikan ke Agent Strategi dengan catatan")}>Revisi</button>
          <button className="btn ghost danger" disabled={busy || (note[s.id] ?? "").trim().length < 5} onClick={() => run(() => api(`/api/strategies/${s.id}/review`, "POST", { decision: "rejected", note: note[s.id] }), "Strategi ditolak; disusun ulang dari awal")}>Tolak</button>
          {isOwner && <a className="small" href={`/dashboard/strategi?client=${s.client_id}&period=${s.period}`}>Sunting di Strategi</a>}</div></div>}
      {s.status === "approved" && fs && !fg && !cg && <div className="rb-box"><b>Feed</b> <span className="small">{fs.copy_ok}/{fs.total} copy disetujui · {fs.designed}/{fs.total} berdesain</span>
        <div className="row" style={{ marginTop: 6 }}><button className="btn" disabled={busy || !fs.ready} onClick={() => run(() => api(`/api/strategies/${s.id}/submit-feed`, "POST"), "Feed masuk Gerbang 1")}>Kirim ke Gerbang 1</button>
          {!fs.ready && <span className="hint">Lengkapi copy & desain semua slot dulu.</span>}</div></div>}
      {fg && <div className="rb-box"><b>Feed menunggu Gerbang 1 (ronde {fg.round})</b> <button className="btn" style={{ marginLeft: 8 }} onClick={() => setFeed(fg.id)}>Tinjau feed</button></div>}
      {cg && <div className="rb-box"><b>Menunggu klien</b> <span className="small">revisi {Math.min(cg.round, cg.round_limit)} dari {cg.round_limit} · dikirim {new Date(cg.created_at).toLocaleDateString("id-ID")}</span>
        {isOwner && <button className="btn ghost" style={{ marginLeft: 8 }} onClick={() => setFeed(cg.id)}>Lihat seperti klien</button>}</div>}
      {extra && <div className="rb-box bad"><b>Revisi tambahan diminta klien</b> (ronde {extra.round} &gt; jatah {extra.round_limit}). {extra.note && <>“{extra.note}”</>}
        {isOwner ? <div className="row" style={{ marginTop: 6 }}><button className="btn" disabled={busy} onClick={() => run(() => api(`/api/review-gates/${extra.id}/extra`, "POST"), "Revisi tambahan diteruskan ke agen")}>Biaya sudah disepakati · proses revisi</button></div> : <p className="hint">Menunggu konfirmasi owner.</p>}</div>}
      {lastClient?.status === "approved" && <p className="tag ok">Disetujui klien</p>}
    </div>;
  });
  return <div className="rb-wrap">
    <div className="row sp"><h2 style={{ margin: 0 }}>Review & approval</h2><span className="small mute">Gerbang 1 internal → Gerbang 2 klien. Revisi kembali ke agen terkait dengan catatan.</span></div>
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    {cards.length ? <div className="grid g2">{cards}</div> : <p className="mute small">Belum ada strategi untuk bulan ini.</p>}
    {feed && <div className="drawer-bg" onClick={() => setFeed(null)}><aside className="drawer wide" role="dialog" aria-modal="true" aria-label="Tinjau feed" onClick={(e) => e.stopPropagation()}>
      <div className="row sp"><span /><button className="btn ghost" onClick={() => setFeed(null)}>Tutup</button></div>
      <FeedReview gateId={feed} mode={b.gates.find((g) => g.id === feed)?.gate === "client_review" ? "client" : "internal"} onDone={load} /></aside></div>}
  </div>;
}
