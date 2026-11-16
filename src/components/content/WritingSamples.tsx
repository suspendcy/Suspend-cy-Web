"use client";
import { useEffect, useState } from "react";
type S = { id: string; text: string; kind: string; source: string; featured: boolean; created_at: string };
const SRC: Record<string, string> = { client: "dari klien", instagram: "Instagram", approved: "copy disetujui", manual: "manual" };
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }

/** Contoh tulisan klien/brand — 3–5 yang ditandai dipakai Copywriter sebagai few-shot. */
export function WritingSamples({ clientId, isOwner }: { clientId: string; isOwner: boolean }) {
  const [items, setItems] = useState<S[] | null>(null), [text, setText] = useState(""), [kind, setKind] = useState("caption"), [src, setSrc] = useState("client");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const load = () => api(`/api/clients/${clientId}/writing-samples`, "GET").then((j) => setItems(j.samples)).catch((e) => setErr(e.message));
  useEffect(() => { setItems(null); load(); }, [clientId]); // eslint-disable-line
  const run = async (fn: () => Promise<{ added?: number }>, ok: (j: { added?: number }) => string) => { setBusy(true); setErr(null); setMsg(null); try { const j = await fn(); setMsg(ok(j)); await load(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const featured = (items ?? []).filter((x) => x.featured).length;
  return <div className="card"><div className="row sp"><h3 style={{ margin: 0 }}>Contoh tulisan (few-shot Copywriter)</h3><span className={`tag ${featured >= 3 && featured <= 5 ? "ok" : "warn"}`}>{featured} ditandai · ideal 3–5</span></div>
    <p className="mute small">Copywriter meniru cara bicara dari contoh ini, bukan isinya. Pakai caption asli klien yang paling “dia banget”.</p>
    <div className="row" style={{ margin: "8px 0" }}>
      <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/clients/${clientId}/writing-samples`, "POST", { action: "import_ig" }), (j) => j.added ? `${j.added} caption IG ditambahkan` : "Tidak ada caption baru dari IG")}>Ambil dari Instagram</button>
      <button className="btn ghost" disabled={busy} onClick={() => run(() => api(`/api/clients/${clientId}/writing-samples`, "POST", { action: "import_approved" }), (j) => j.added ? `${j.added} copy disetujui ditambahkan` : "Belum ada copy disetujui yang baru")}>Ambil dari copy disetujui</button>
    </div>
    <label htmlFor="ws-text" className="small">Tempel contoh tulisan</label>
    <textarea id="ws-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Caption, hook, atau potongan naskah yang pernah dipakai brand ini…" />
    <div className="row" style={{ marginTop: 6 }}>
      <select aria-label="Jenis" value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: "auto" }}><option value="caption">Caption</option><option value="hook">Hook</option><option value="script">Naskah</option></select>
      <select aria-label="Sumber" value={src} onChange={(e) => setSrc(e.target.value)} style={{ width: "auto" }}><option value="client">Dari klien</option><option value="manual">Ditulis tim</option></select>
      <button className="btn" disabled={busy || text.trim().length < 20} onClick={() => run(() => api(`/api/clients/${clientId}/writing-samples`, "POST", { text, kind, source: src }), () => { setText(""); return "Contoh ditambahkan"; })}>Tambah</button>
    </div>
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    {items === null ? <p className="mute small">Memuat…</p> : !items.length ? <p className="mute small">Belum ada contoh. Tanpa contoh, Copywriter hanya berpegang pada aturan copy di Creative Spec.</p> :
      <ul style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>{items.map((x) => <li key={x.id} style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
        <div className="row sp small"><span className="mute">{x.kind} · {SRC[x.source] ?? x.source}{x.featured ? " · dipakai" : ""}</span>
          {isOwner && <span className="row" style={{ gap: 6 }}><button className="btn ghost" style={{ padding: "2px 10px" }} onClick={() => run(() => api(`/api/writing-samples/${x.id}`, "PATCH", { featured: !x.featured }), () => x.featured ? "Tidak dipakai lagi" : "Ditandai dipakai")}>{x.featured ? "Lepas" : "Pakai"}</button>
            <button className="btn ghost" style={{ padding: "2px 10px" }} onClick={() => run(() => api(`/api/writing-samples/${x.id}`, "DELETE"), () => "Contoh dihapus")}>Hapus</button></span>}</div>
        <p className="small" style={{ whiteSpace: "pre-wrap", margin: "4px 0 0" }}>{x.text.length > 280 ? x.text.slice(0, 280) + "…" : x.text}</p></li>)}</ul>}
  </div>;
}
