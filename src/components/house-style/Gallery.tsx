"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { SCHEMA, type Ref } from "@/lib/house-style";
const G = SCHEMA.gallery, lab = (list: [string, string][], k: string) => list.find((x) => x[0] === k)?.[1] ?? k;
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
type Form = { id?: string; title: string; kind: string; roles: string[]; line: string; mood: string; product: string; agents: string[]; why: string; featured: boolean; url: string; storage_path: string | null; source: string; credit: string };
const EMPTY: Form = { title: "", kind: "video", roles: [], line: "umum", mood: "", product: "", agents: [], why: "", featured: false, url: "", storage_path: null, source: "eksternal", credit: "" };

/** Bagian F: galeri referensi bertag. Unggulan maks 10 (5–10 contoh terbaik) jadi acuan utama agen. */
export function Gallery({ canEdit, initial }: { canEdit: boolean; initial: Ref[] }) {
  const [refs, setRefs] = useState(initial), [f, setF] = useState<Form | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [role, setRole] = useState(""), [line, setLine] = useState(""), [agent, setAgent] = useState(""), [preview, setPreview] = useState<string | null>(null);
  const featured = refs.filter((r) => r.featured).length;
  const list = useMemo(() => refs.filter((r) => (!role || r.roles.includes(role)) && (!line || r.line === line) && (!agent || r.agents.includes(agent))), [refs, role, line, agent]);
  async function reload() { const j = await api("/api/house-refs", "GET"); setRefs(j.refs); }
  async function save() {
    if (!f) return; setBusy(true); setErr(null);
    const payload = { title: f.title, kind: f.kind, roles: f.roles, line: f.line, mood: f.mood, product: f.product, agents: f.agents, why: f.why, featured: f.featured, url: f.url || null, storage_path: f.storage_path, source: f.source, credit: f.credit };
    try { if (f.id) await api(`/api/house-refs/${f.id}`, "PATCH", payload); else await api("/api/house-refs", "POST", payload); setF(null); setPreview(null); await reload(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function upload(file: File) {
    if (!f) return; setErr(null); setBusy(true);
    if (file.size > 50 * 1024 * 1024) { setErr("Maksimal 50 MB. Untuk video panjang, unggah potongan 10–20 detik atau tempel tautan."); setBusy(false); return; }
    const path = `agency/refs/${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-60)}`;
    const { error } = await supabaseBrowser().storage.from("assets").upload(path, file, { contentType: file.type });
    if (error) setErr("Gagal mengunggah: " + error.message); else { setF({ ...f, storage_path: path, kind: file.type.startsWith("video") ? "video" : f.kind }); setPreview(URL.createObjectURL(file)); }
    setBusy(false);
  }
  async function toggle(r: Ref) { setErr(null); try { await api(`/api/house-refs/${r.id}`, "PATCH", { featured: !r.featured }); await reload(); } catch (e) { setErr((e as Error).message); } }
  async function remove(r: Ref) { if (!confirm(`Hapus referensi "${r.title}"?`)) return; try { await api(`/api/house-refs/${r.id}`, "DELETE"); await reload(); } catch (e) { setErr((e as Error).message); } }
  const chips = (all: [string, string][], val: string[], set: (v: string[]) => void, name: string) => <div className="row" role="group" aria-label={name}>{all.map(([k, l]) => <label key={k} className="choice" data-on={val.includes(k)} style={{ padding: "6px 10px" }}><input type="checkbox" checked={val.includes(k)} onChange={() => set(val.includes(k) ? val.filter((x) => x !== k) : [...val, k])} />{l}</label>)}</div>;

  return <section className="card">
    <p className="mute">{G.intro}</p>
    <div className="row sp" style={{ marginBottom: 12 }}>
      <div className="row">
        <select aria-label="Filter peran" value={role} onChange={(e) => setRole(e.target.value)} style={{ width: "auto" }}><option value="">Semua peran</option>{G.roles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Filter lini" value={line} onChange={(e) => setLine(e.target.value)} style={{ width: "auto" }}><option value="">Semua lini</option>{G.lines.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Filter agen" value={agent} onChange={(e) => setAgent(e.target.value)} style={{ width: "auto" }}><option value="">Semua agen</option>{G.agents.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <div className="row"><span className={`tag ${featured >= 5 && featured <= G.max_featured ? "ok" : "warn"}`}>Unggulan {featured}/{G.max_featured}</span>{canEdit && <button className="btn" onClick={() => { setF({ ...EMPTY }); setPreview(null); setErr(null); }}>+ Tambah referensi</button>}</div>
    </div>
    {err && <p className="err" role="alert">{err}</p>}
    {f && <div className="card hs-refform">
      <h3>{f.id ? "Ubah referensi" : "Referensi baru"}</h3>
      <div className="grid g2">
        <div>{preview ? (f.kind === "video" && f.storage_path && !/\.(jpe?g|png|webp)$/i.test(f.storage_path) ? <video src={preview} controls muted style={{ width: "100%", borderRadius: 10 }} /> : <img src={preview} alt="" style={{ width: "100%", borderRadius: 10 }} />) : <div className="hs-drop mute">Belum ada file</div>}
          <label className="btn ghost" style={{ marginTop: 8 }}>{f.storage_path ? "Ganti file" : "Unggah gambar/video"}<input type="file" hidden accept="image/*,video/*" onChange={(e) => { const x = e.target.files?.[0]; if (x) upload(x); e.target.value = ""; }} /></label>
          <label htmlFor="rfUrl">atau tautan (Instagram/TikTok/Drive)</label><input id="rfUrl" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></div>
        <div>
          <label htmlFor="rfT">Judul</label><input id="rfT" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Brand · ide utamanya" />
          <div className="grid g2"><div><label htmlFor="rfK">Jenis</label><select id="rfK" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{G.kinds.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div><label htmlFor="rfL">Lini bisnis</label><select id="rfL" value={f.line} onChange={(e) => setF({ ...f, line: e.target.value })}>{G.lines.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></div>
          <div className="grid g2"><div><label htmlFor="rfM">Mood (pisahkan koma)</label><input id="rfM" value={f.mood} onChange={(e) => setF({ ...f, mood: e.target.value })} placeholder="hangat, playful" /></div>
            <div><label htmlFor="rfP">Produk</label><input id="rfP" value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} placeholder="Skincare, minuman, …" /></div></div>
        </div>
      </div>
      <label>Acuan untuk peran</label>{chips(G.roles, f.roles, (v) => setF({ ...f, roles: v }), "Peran")}
      <label>Dipakai agen</label>{chips(G.agents, f.agents, (v) => setF({ ...f, agents: v }), "Agen")}
      <label htmlFor="rfW">Kenapa ini bagus?</label><textarea id="rfW" rows={3} value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} placeholder="Apa yang membuat hook/visual/ceritanya berhasil, dan bagian mana yang boleh kita pelajari." />
      <div className="hint">{f.why.trim().length}/20 karakter minimal. Tulis polanya, bukan sekadar “bagus”.</div>
      <div className="grid g2"><div><label htmlFor="rfS">Sumber</label><select id="rfS" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="eksternal">Referensi luar (dipelajari, tidak ditiru)</option><option value="suspendcy">Karya Suspend-cy</option></select></div>
        <div><label htmlFor="rfC">Kredit / akun</label><input id="rfC" value={f.credit} onChange={(e) => setF({ ...f, credit: e.target.value })} placeholder="@akun" /></div></div>
      <label className="choice" data-on={f.featured} style={{ marginTop: 12 }}><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} />Jadikan unggulan (acuan utama agen, maks {G.max_featured})</label>
      <div className="row" style={{ marginTop: 12 }}><button className="btn" disabled={busy || !f.title.trim() || f.why.trim().length < 20} onClick={save}>{busy ? "Menyimpan…" : "Simpan"}</button><button className="btn ghost" onClick={() => setF(null)}>Batal</button></div>
    </div>}
    <div className="hs-gal">{list.map((r) => <article key={r.id} className={`hs-ref${r.featured ? " feat" : ""}`}>
      <div className="hs-thumb">{r.thumb ? (/\.(mp4|mov|webm)(\?|$)/i.test(r.thumb) ? <video src={r.thumb} muted controls preload="metadata" /> : <img src={r.thumb} alt={`Cuplikan ${r.title}`} loading="lazy" />) : <span className="mute small">Belum ada file</span>}{r.featured && <span className="tag ok hs-badge">Unggulan</span>}</div>
      <div className="hs-ref-b"><h3>{r.title}</h3>
        <div className="row small" style={{ gap: 4 }}><span className="tag">{lab(G.kinds, r.kind)}</span><span className="tag">{lab(G.lines, r.line)}</span>{r.roles.map((x) => <span key={x} className="tag">{lab(G.roles, x)}</span>)}</div>
        <p className="small" style={{ margin: "8px 0" }}>{r.why}</p>
        <p className="mute small" style={{ margin: 0 }}>{[r.product, r.mood.join(", "), r.stats, r.source === "eksternal" ? "referensi luar" : "karya Suspend-cy"].filter(Boolean).join(" · ")}</p>
        <p className="mute small" style={{ margin: "4px 0 0" }}>Agen: {r.agents.map((a) => lab(G.agents, a)).join(", ") || "–"}</p>
        {canEdit && <div className="row" style={{ marginTop: 8 }}><button className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => toggle(r)}>{r.featured ? "Lepas unggulan" : "Jadikan unggulan"}</button>
          <button className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => { setF({ id: r.id, title: r.title, kind: r.kind, roles: r.roles, line: r.line, mood: r.mood.join(", "), product: r.product ?? "", agents: r.agents, why: r.why, featured: r.featured, url: r.url ?? "", storage_path: r.storage_path, source: r.source, credit: r.credit ?? "" }); setPreview(r.thumb ?? null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Ubah</button>
          <button className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => remove(r)}>Hapus</button></div>}
      </div></article>)}</div>
    {!list.length && <p className="mute">Tidak ada referensi untuk filter ini.</p>}
  </section>;
}
