"use client";
import { useEffect, useState } from "react";
import type { Deck, PlanTile } from "@/lib/pitch/deck";
import { FeedCompare } from "@/components/pitch/FeedCompare";
import { Mockup3D, MockThumb, OBJS } from "@/components/pitch/MockupViewer";
import { downloadPng, downloadSvg } from "@/lib/design/export";
import { TEMPLATES } from "@/lib/design/render";
type D = { id: string; version: number; frame: number; template: string; composition: string | null; width: number; height: number; svg: string; checks: { level: string; msg: string }[]; status: string; note: string | null; engine: string; support: { ai?: boolean }; created_at: string };
type Link = { id: string; expires_at: string; revoked: boolean; views: number; last_viewed_at: string | null; created_at: string };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const ST: Record<string, [string, string]> = { draft: ["Draf", ""], review: ["Menunggu review", "warn"], changes: ["Perlu revisi", "bad"], approved: ["Disetujui", "ok"], requested: ["Diminta", "warn"], in_progress: ["Dikerjakan", ""] };
const COLORS = [["primary", "Utama"], ["secondary", "Kedua"], ["accent", "Aksen"], ["light", "Terang"], ["dark", "Gelap"]];

/** Tahap 5 di halaman klien: Agent Desain, feed mockup sekarang vs rencana, mockup 3D, kesiapan & tautan pitching. */
export function DesignStudio({ clientId, isOwner }: { clientId: string; isOwner: boolean }) {
  const [deck, setDeck] = useState<Deck | null>(null), [links, setLinks] = useState<Link[]>([]), [newUrl, setNewUrl] = useState<string | null>(null);
  const [open, setOpen] = useState<PlanTile | null>(null), [mk, setMk] = useState<string | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const [req, setReq] = useState({ obj: "kaos", color: "primary", note: "" });
  const load = async () => { const [d, l] = await Promise.all([api(`/api/clients/${clientId}/pitch-deck`), api(`/api/clients/${clientId}/pitch-links`)]); setDeck(d); setLinks(l.links); };
  useEffect(() => { load().catch((e) => setErr(e.message)); }, [clientId]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: (r: any) => string) => { setBusy(true); setErr(null); setMsg(null); try { const r = await fn(); setMsg(ok(r)); await load(); } catch (e) { setErr((e as Error).message); } setBusy(false); }; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!deck) return <section className="card" style={{ marginBottom: 16 }}><h2>Desain & Feed Mockup</h2>{err ? <p className="err">{err}</p> : <p className="mute">Memuat…</p>}</section>;
  const R = deck.readiness, brand = { ...deck.brand, name: deck.client.name }, cur = deck.mockups.find((m) => m.id === mk);
  return <section className="card" style={{ marginBottom: 16 }}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Desain & Feed Mockup</h2>
      <span className={`tag ${R.ready ? "ok" : "warn"}`}>{R.ready ? (R.waived ? "Siap (syarat mockup dilewati owner)" : "Siap pitching & pembayaran") : "Belum siap pitching"}</span></div>
    <p className="mute small">Agent Desain merender dari template (warna, font, logo klien + komposisi House Style). Foto memakai aset asli klien; image model tidak dipakai. Wajib siap sebelum pitching dan sebelum klien bisa membayar.</p>
    <div className="row small" style={{ gap: 8, margin: "6px 0 10px" }}>
      {R.feed.required && <span className={`tag ${R.feed.designed >= R.feed.needed && R.feed.needed > 0 ? "ok" : "warn"}`}>Feed {R.feed.designed}/{R.feed.needed || 9} slot · {R.feed.approved} disetujui</span>}
      {R.mockup3d.required && <span className={`tag ${R.mockup3d.done ? "ok" : "warn"}`}>Mockup 3D {R.mockup3d.done}/{Math.max(1, R.mockup3d.total)}</span>}
      <span className={`tag ${R.strategy ? "ok" : ""}`}>{R.strategy ? "Strategi ada" : "Strategi belum ada"}</span>
    </div>
    <div className="row" style={{ marginBottom: 12 }}>
      <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/clients/${clientId}/designs`, "POST"), (r) => r.rendered ? `${r.rendered} slot dirender` : "Tidak ada slot baru yang siap dirender (slot perlu copy dulu)")}>Render desain yang belum ada</button>
      <a className="btn ghost" href={`/presentasi/${clientId}`} target="_blank" rel="noopener">Mode presentasi</a>
      <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await api(`/api/clients/${clientId}/pitch-links`, "POST", { days: 14 }); setNewUrl(r.url); return r; }, () => "Tautan klien dibuat, berlaku 14 hari")}>Buat tautan untuk klien</button>
      {isOwner && <label className="small row" style={{ gap: 6 }}><input type="checkbox" style={{ width: "auto" }} checked={R.waived} onChange={(e) => run(() => api(`/api/clients/${clientId}`, "PATCH", { mockup_waived: e.target.checked }), () => e.target.checked ? "Syarat mockup dilewati untuk klien ini" : "Syarat mockup berlaku lagi")} />Lewati syarat mockup</label>}
    </div>
    {newUrl && <div className="sim-note" style={{ marginBottom: 10 }}>Salin sekarang, tautan hanya tampil sekali: <code style={{ wordBreak: "break-all" }}>{newUrl}</code> <button className="btn ghost" style={{ padding: "2px 10px" }} onClick={() => navigator.clipboard?.writeText(newUrl)}>Salin</button></div>}
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    <FeedCompare deck={deck} onOpen={setOpen} />
    {!!links.length && <details style={{ marginTop: 10 }}><summary className="small">Tautan pitching ({links.filter((l) => !l.revoked).length} aktif)</summary><ul className="small">{links.map((l) => <li key={l.id}>
      Dibuat {new Date(l.created_at).toLocaleDateString("id-ID")} · berlaku s.d. {new Date(l.expires_at).toLocaleDateString("id-ID")} · dibuka {l.views}×{l.revoked ? " · dicabut" : ""}
      {!l.revoked && <> <button className="btn ghost" style={{ padding: "1px 8px" }} onClick={() => run(() => api(`/api/pitch-links/${l.id}`, "DELETE"), () => "Tautan dicabut")}>Cabut</button></>}</li>)}</ul></details>}
    <h3 style={{ marginTop: 18 }}>Mockup 3D packaging & merchandise</h3>
    {!deck.mockups.length ? <p className="mute small">Belum ada permintaan mockup.{R.mockup3d.required ? " Paket klien ini butuh minimal 1 mockup sebelum pitching." : ""}</p> :
      <div className="mk-list">{deck.mockups.map((m) => <div key={m.id} className="mk-card"><button type="button" className="linklike" onClick={() => setMk(m.id)} aria-label={`Lihat 3D ${m.obj}`}><MockThumb brand={brand} item={m} /></button>
        <div className="small"><b>{OBJS.find((o) => o.key === m.obj)?.name}</b> · <span className={`tag ${ST[m.status]?.[1] ?? ""}`}>{ST[m.status]?.[0] ?? m.status}</span></div>
        <select aria-label="Status mockup" value={m.status} onChange={(e) => run(() => api(`/api/mockups/${m.id}`, "PATCH", { status: e.target.value }), () => "Status mockup diperbarui")}>{Object.entries(ST).filter(([k]) => k !== "draft").map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div>)}</div>}
    <div className="row" style={{ marginTop: 8 }}>
      <select aria-label="Objek" value={req.obj} onChange={(e) => setReq({ ...req, obj: e.target.value })} style={{ width: "auto" }}>{OBJS.map((o) => <option key={o.key} value={o.key}>{o.name} · {o.print}</option>)}</select>
      <select aria-label="Warna dasar" value={req.color} onChange={(e) => setReq({ ...req, color: e.target.value })} style={{ width: "auto" }}>{COLORS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <input aria-label="Catatan" placeholder="Catatan (ukuran, bahan, posisi logo)…" value={req.note} onChange={(e) => setReq({ ...req, note: e.target.value })} style={{ flex: 1, minWidth: 180 }} />
      <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/clients/${clientId}/mockups`, "POST", req), () => "Mockup ditambahkan; tugas desainer 3D dibuat")}>Tambah mockup</button>
    </div>
    {cur && <div className="drawer-bg" onClick={() => setMk(null)}><aside className="drawer light-in" role="dialog" aria-modal="true" aria-label="Mockup 3D" onClick={(e) => e.stopPropagation()}>
      <div className="row sp"><h2 style={{ margin: 0 }}>Mockup {OBJS.find((o) => o.key === cur.obj)?.name}</h2><button className="btn ghost" onClick={() => setMk(null)}>Tutup</button></div>
      <Mockup3D brand={brand} item={cur} /></aside></div>}
    {open && <DesignDrawer tile={open} onClose={() => setOpen(null)} onChanged={load} />}
  </section>;
}

function DesignDrawer({ tile, onClose, onChanged }: { tile: PlanTile; onClose: () => void; onChanged: () => void }) {
  const [ds, setDs] = useState<D[] | null>(null), [v, setV] = useState<number | null>(null), [f, setF] = useState(0), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const load = async () => { const j = await api(`/api/slots/${tile.slot_id}/designs`); setDs(j.designs); setV(j.designs[0]?.version ?? null); setF(0); };
  useEffect(() => { load().catch((e) => setErr(e.message)); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [tile.slot_id]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); await load(); setMsg(ok); onChanged(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const vers = Array.from(new Set((ds ?? []).map((d) => d.version))), frames = (ds ?? []).filter((d) => d.version === v), d = frames[f], latest = v === vers[0];
  const name = `desain-${tile.format}-${(tile.date ?? "").slice(0, 10)}-v${v}-${f + 1}`;
  return <div className="drawer-bg" onClick={onClose}><aside className="drawer" role="dialog" aria-modal="true" aria-label="Desain slot" onClick={(e) => e.stopPropagation()}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Desain · {tile.format} · {tile.pillar}</h2><button className="btn ghost" onClick={onClose}>Tutup</button></div>
    {err && <p className="err">{err}</p>}
    {!d ? <p className="mute">Memuat…</p> : <>
      <div className="row sp small" style={{ margin: "6px 0" }}>
        <span><span className={`tag ${ST[d.status]?.[1] ?? ""}`}>{ST[d.status]?.[0]}</span> · {TEMPLATES[d.template] ?? d.template} · {d.engine === "template" ? "template (tanpa image model)" : d.engine}{d.support?.ai ? " · ada elemen AI" : ""}</span>
        <select aria-label="Versi" value={v ?? ""} onChange={(e) => { setV(Number(e.target.value)); setF(0); }} style={{ width: "auto" }}>{vers.map((x) => <option key={x} value={x}>Versi {x}</option>)}</select></div>
      <div className="ds-view" style={{ aspectRatio: `${d.width}/${d.height}`, width: `min(100%, calc(70vh * ${d.width / d.height}))` }} dangerouslySetInnerHTML={{ __html: d.svg }} />
      {frames.length > 1 && <div className="row" style={{ justifyContent: "center", marginTop: 6 }}><button className="btn ghost" disabled={f === 0} onClick={() => setF(f - 1)}>←</button><span className="small">Slide {f + 1}/{frames.length}</span><button className="btn ghost" disabled={f === frames.length - 1} onClick={() => setF(f + 1)}>→</button></div>}
      {!!d.checks.length && <ul className="lint">{d.checks.map((c, i) => <li key={i} className={c.level}>{c.level === "error" ? "Wajib dibenahi" : "Cek"}: {c.msg}</li>)}</ul>}
      {d.note && <p className="sim-note">Catatan revisi: {d.note}</p>}
      {msg && <p className="tag ok" role="status">{msg}</p>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn ghost" disabled={busy} onClick={() => run(() => downloadSvg(d.svg, name), "SVG diunduh — bisa dibuka di Figma, Illustrator, atau Canva")}>Unduh SVG</button>
        <button className="btn ghost" disabled={busy} onClick={() => run(() => downloadPng(d.svg, d.width, d.height, name), "PNG diunduh")}>Unduh PNG</button>
        <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/slots/${tile.slot_id}/designs`, "POST", { variant: vers[0] }), "Variasi baru dibuat")}>Variasi lain</button>
      </div>
      {latest && d.status !== "approved" && <div className="card" style={{ marginTop: 12 }}><h3>Review desain</h3>
        <label htmlFor="ds-note">Catatan (wajib bila minta revisi)</label><textarea id="ds-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: logo terlalu kecil, pakai foto latte art." />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" disabled={busy} onClick={() => run(() => api(`/api/designs/${d.id}/decision`, "POST", { decision: "approved", note }), "Desain disetujui")}>Setujui</button>
          <button className="btn ghost" disabled={busy || note.trim().length < 5} onClick={() => run(() => api(`/api/designs/${d.id}/decision`, "POST", { decision: "changes", note }), "Revisi dicatat; Agent Desain membuat versi baru, desainer menyempurnakan sesuai catatan")}>Minta revisi</button>
        </div></div>}
    </>}
  </aside></div>;
}
