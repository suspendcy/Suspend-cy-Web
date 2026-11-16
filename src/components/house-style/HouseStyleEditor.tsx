"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SCHEMA, DEFAULT_RULES, getPath, setPath, completeness, type Field, type Rules, type Ref } from "@/lib/house-style";
import { Gallery } from "./Gallery";
import { SafeZonePreview } from "./SafeZonePreview";

type Version = { id: string; version: number; title: string; notes: string | null; is_active: boolean; created_at: string };
type Props = { canEdit: boolean; active: { id: string; version: number; rules: Rules } | null; draft: { rules: Rules; updated_at: string } | null; versions: Version[]; refs: Ref[]; clients: { id: string; name: string }[] };
async function api(url: string, method: string, data?: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? "Gagal"), { fields: j.fields });
  return j;
}
const TABS = [...SCHEMA.sections.map((s) => [s.key as string, `${s.code} · ${s.title}`]), ["gallery", `${SCHEMA.gallery.code} · Galeri`], ["agents", "Untuk agen"], ["history", "Riwayat versi"]] as [string, string][];
const jam = (d: string) => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export function HouseStyleEditor({ canEdit, active, draft, versions, refs, clients }: Props) {
  const router = useRouter();
  const base = draft?.rules ?? active?.rules ?? DEFAULT_RULES;
  const [rules, setRules] = useState<Rules>(base);
  const [tab, setTab] = useState<string>(() => { try { return sessionStorage.getItem("hs-tab") || "identity"; } catch { return "identity"; } });
  const [saved, setSaved] = useState<string | null>(draft ? `Draf tersimpan ${jam(draft.updated_at)}` : null);
  const [dirty, setDirty] = useState(!!draft), [err, setErr] = useState<string[]>([]), [publishing, setPublishing] = useState(false), [notes, setNotes] = useState(""), [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<{ version: number; rules: Rules } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const pct = useMemo(() => completeness(rules), [rules]);
  useEffect(() => { try { sessionStorage.setItem("hs-tab", tab); } catch {} }, [tab]);

  function update(path: string, v: unknown) {
    if (!canEdit) return;
    setRules((r) => setPath(r, path, v)); setDirty(true); setSaved("Menyimpan draf…");
  }
  // draf disimpan otomatis 1,2 detik setelah ketikan terakhir
  useEffect(() => {
    if (!canEdit || !dirty) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => { try { const j = await api("/api/house-style/draft", "PUT", { rules, base_id: active?.id ?? null }); setSaved(`Draf tersimpan ${jam(j.at)}`); } catch { setSaved("Draf belum tersimpan (cek koneksi)"); } }, 1200);
    return () => clearTimeout(timer.current);
  }, [rules]); // eslint-disable-line react-hooks/exhaustive-deps

  async function publish() {
    setBusy(true); setErr([]);
    try { const j = await api("/api/house-style", "POST", { rules, notes }); setPublishing(false); setNotes(""); setDirty(false); setSaved(`Versi ${j.version} terbit. Tim langsung memakai versi ini.`); router.refresh(); }
    catch (e) { const f = (e as { fields?: Record<string, string> }).fields; setErr(f ? Object.values(f) : [(e as Error).message]); }
    setBusy(false);
  }
  async function discard() {
    if (!confirm("Buang semua perubahan draf dan kembali ke versi aktif?")) return;
    await api("/api/house-style/draft", "DELETE"); setRules(active?.rules ?? DEFAULT_RULES); setDirty(false); setSaved(null);
  }
  function loadDefault() { if (confirm("Ganti isi editor dengan draf awal Suspend-cy? Perubahan Anda tetap bisa dibuang lewat \"Buang draf\".")) { setRules(DEFAULT_RULES); setDirty(true); } }

  const shown = viewing?.rules ?? rules, editing = canEdit && !viewing;
  const section = SCHEMA.sections.find((s) => s.key === tab);
  return <div className="hs">
    <div className="hs-top">
      <div><h1 style={{ marginBottom: 2 }}>House Style</h1>
        <p className="mute small" style={{ margin: 0 }}>{active ? `Versi aktif v${active.version}` : "Belum ada versi terbit"}{canEdit ? "" : " · hanya baca (diatur owner)"}{viewing ? ` · sedang melihat v${viewing.version}` : ""}</p></div>
      {canEdit && !viewing && <div className="row">
        {saved && <span className="mute small" role="status">{saved}</span>}
        <button className="btn ghost" onClick={loadDefault}>Isi draf awal</button>
        {dirty && <button className="btn ghost" onClick={discard}>Buang draf</button>}
        <button className="btn" disabled={!dirty} onClick={() => { setPublishing(true); setErr([]); }}>Terbitkan versi baru</button>
      </div>}
      {viewing && <button className="btn ghost" onClick={() => setViewing(null)}>Kembali ke {canEdit ? "editor" : "versi aktif"}</button>}
    </div>
    {publishing && <div className="card" style={{ margin: "12px 0" }}>
      <label htmlFor="hsNotes">Apa yang berubah di versi ini?</label>
      <input id="hsNotes" value={notes} onChange={(e) => { setNotes(e.target.value); setErr([]); }} placeholder="mis. Safe zone TikTok diperbarui, preset grading F&B ditambah" maxLength={300} />
      <div className="row" style={{ marginTop: 10 }}><button className="btn" disabled={busy || notes.trim().length < 5} onClick={publish}>{busy ? "Menerbitkan…" : "Terbitkan"}</button><button className="btn ghost" onClick={() => setPublishing(false)}>Batal</button>
        <span className="hint">Versi lama tetap tersimpan dan bisa dipulihkan.</span></div>
    </div>}
    {!!err.length && <div className="card" role="alert" style={{ margin: "12px 0", borderColor: "var(--bad)" }}><b>Belum bisa diterbitkan:</b><ul className="small">{err.map((x) => <li key={x}>{x}</li>)}</ul></div>}

    <nav className="hs-tabs" role="tablist" aria-label="Bagian house style">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
      {l}{pct[k] != null && <i className={pct[k] === 100 ? "ok" : ""} aria-label={`${pct[k]}% terisi`}>{pct[k]}%</i>}</button>)}</nav>

    {section && <section className="card hs-sec" aria-label={section.title}>
      <p className="mute">{section.intro}</p>
      {section.fields.map((f) => <FieldBlock key={f.path} f={f} path={`${section.key}.${f.path}`} value={getPath(shown, `${section.key}.${f.path}`)} edit={editing} onChange={update}>
        {section.key === "design" && f.path === "safe_zones" && <SafeZonePreview rows={(getPath(shown, "design.safe_zones") ?? []) as Record<string, string>[]} />}
      </FieldBlock>)}
    </section>}
    {tab === "gallery" && <Gallery canEdit={canEdit} initial={refs} />}
    {tab === "agents" && <AgentBrief clients={clients} />}
    {tab === "history" && <History versions={versions} canEdit={canEdit} onView={async (id) => { const j = await api(`/api/house-style?id=${id}`, "GET"); setViewing({ version: j.version.version, rules: j.version.rules }); setTab("identity"); }} />}
  </div>;
}

function FieldBlock({ f, path, value, edit, onChange, children }: { f: Field; path: string; value: unknown; edit: boolean; onChange: (p: string, v: unknown) => void; children?: React.ReactNode }) {
  const id = "f-" + path.replace(/\W/g, "-");
  return <div className="hs-field">
    <label htmlFor={f.type === "text" || f.type === "textarea" ? id : undefined} className="hs-label">{f.label}</label>
    {f.hint && (edit || f.type === "table") && <div className="hint" style={{ marginTop: -2, marginBottom: 6 }}>{f.hint}</div>}
    {f.type === "text" && (edit ? <input id={id} value={String(value ?? "")} onChange={(e) => onChange(path, e.target.value)} /> : <p>{String(value ?? "–")}</p>)}
    {f.type === "textarea" && (edit ? <textarea id={id} rows={4} value={String(value ?? "")} onChange={(e) => onChange(path, e.target.value)} /> : <p style={{ whiteSpace: "pre-line" }}>{String(value ?? "–")}</p>)}
    {f.type === "list" && <ListEditor items={(value as string[]) ?? []} edit={edit} label={f.label} onChange={(v) => onChange(path, v)} />}
    {f.type === "table" && <TableEditor rows={(value as Record<string, string>[]) ?? []} f={f} edit={edit} onChange={(v) => onChange(path, v)} />}
    {children}
  </div>;
}

function ListEditor({ items, edit, label, onChange }: { items: string[]; edit: boolean; label: string; onChange: (v: string[]) => void }) {
  if (!edit) return items.length ? <ul className="hs-list-view">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="mute">Belum diisi.</p>;
  const set = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: number) => { const a = [...items]; const t = a[i]; a[i] = a[i + d]; a[i + d] = t; onChange(a); };
  return <div className="hs-list">{items.map((x, i) => <div key={i} className="hs-li">
    <span className="mute small" aria-hidden>{i + 1}</span>
    <input value={x} aria-label={`${label} butir ${i + 1}`} onChange={(e) => set(i, e.target.value)} />
    <button type="button" className="ib" aria-label="Naikkan" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
    <button type="button" className="ib" aria-label="Turunkan" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
    <button type="button" className="ib" aria-label="Hapus butir" onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
  </div>)}<button type="button" className="btn ghost" style={{ padding: "6px 12px" }} onClick={() => onChange([...items, ""])}>+ Tambah butir</button></div>;
}

function TableEditor({ rows, f, edit, onChange }: { rows: Record<string, string>[]; f: Field; edit: boolean; onChange: (v: Record<string, string>[]) => void }) {
  const cols = f.columns ?? [];
  if (!edit) return rows.length ? <div className="tbl"><table><thead><tr>{cols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c.key}>{c.kind === "color" && r[c.key] ? <span className="row" style={{ gap: 6 }}><i className="hs-sw" style={{ background: r[c.key] }} />{r[c.key]}</span> : r[c.key]}</td>)}</tr>)}</tbody></table></div> : <p className="mute">Belum diisi.</p>;
  const set = (i: number, k: string, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return <div className="hs-rows">{rows.map((r, i) => <fieldset key={i} className="hs-row">
    <legend className="small mute">Baris {i + 1}</legend>
    {cols.map((c) => <label key={c.key} className="hs-cell"><span>{c.label}</span>
      {c.kind === "color" ? <span className="row" style={{ flexWrap: "nowrap", gap: 6 }}><input type="color" aria-label={`Pilih ${c.label}`} value={/^#[0-9a-f]{6}$/i.test(r[c.key] ?? "") ? r[c.key] : "#cccccc"} onChange={(e) => set(i, c.key, e.target.value.toUpperCase())} style={{ width: 44, height: 40, padding: 2 }} /><input value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} placeholder="#RRGGBB" /></span>
        : c.key === "how" || c.key === "why" || c.key === "settings" || c.key === "example" || c.key === "rule" || c.key === "note" || c.key === "use"
          ? <textarea rows={2} value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} placeholder={c.kind === "pct" ? "mis. 14%" : ""} />
          : <input value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} placeholder={c.kind === "pct" ? "mis. 14%" : ""} />}
    </label>)}
    <button type="button" className="ib" aria-label={`Hapus baris ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>×</button>
  </fieldset>)}<button type="button" className="btn ghost" style={{ padding: "6px 12px" }} onClick={() => onChange([...rows, Object.fromEntries(cols.map((c) => [c.key, ""]))])}>+ Tambah baris</button></div>;
}

function AgentBrief({ clients }: { clients: { id: string; name: string }[] }) {
  const [role, setRole] = useState("design"), [cid, setCid] = useState(""), [text, setText] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [copied, setCopied] = useState(false);
  useEffect(() => { let off = false; setText(null); setErr(null);
    api(`/api/house-style/brief?role=${role}${cid ? `&client=${cid}` : ""}`, "GET").then((j) => { if (!off) setText(j.brief); }, (e) => { if (!off) setErr((e as Error).message); });
    return () => { off = true; }; }, [role, cid]);
  return <section className="card">
    <p className="mute">Ringkasan house style yang dibawa setiap agen. Pilih klien supaya warna, font, grading, dan suara brand klien ikut masuk (menimpa palet Suspend-cy). Teks ini juga yang nanti dipakai agen AI di Tahap 4.</p>
    <div className="row"><div className="row" role="radiogroup" aria-label="Agen">{SCHEMA.gallery.agents.map(([k, l]) => <label key={k} className="choice" data-on={role === k}><input type="radio" checked={role === k} onChange={() => setRole(k)} />{l}</label>)}</div>
      <select aria-label="Klien" value={cid} onChange={(e) => setCid(e.target.value)} style={{ width: "auto" }}><option value="">Tanpa klien (umum)</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <button className="btn ghost" disabled={!text} onClick={async () => { try { await navigator.clipboard.writeText(text ?? ""); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? "Tersalin" : "Salin brief"}</button></div>
    {err ? <p className="err">{err}</p> : <pre className="hs-brief">{text ?? "Menyusun brief…"}</pre>}
  </section>;
}

function History({ versions, canEdit, onView }: { versions: Version[]; canEdit: boolean; onView: (id: string) => void }) {
  const router = useRouter(), [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  return <section className="card"><p className="mute">Setiap penerbitan menjadi versi baru. Versi lama tidak bisa diubah, tetapi bisa dilihat dan dipulihkan.</p>
    <div className="tbl"><table><thead><tr><th>Versi</th><th>Catatan</th><th>Terbit</th><th /></tr></thead><tbody>
      {versions.map((v) => <tr key={v.id}><td>v{v.version} {v.is_active && <span className="tag ok">aktif</span>}</td><td className="small">{v.notes ?? "–"}</td><td className="small">{jam(v.created_at)}</td>
        <td><div className="row" style={{ justifyContent: "flex-end" }}><button className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => onView(v.id)}>Lihat</button>
          {canEdit && !v.is_active && <button className="btn ghost" style={{ padding: "4px 10px" }} disabled={busy === v.id} onClick={async () => { if (!confirm(`Pulihkan v${v.version} sebagai versi baru?`)) return; setBusy(v.id); try { await api(`/api/house-style/${v.id}/restore`, "POST"); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(null); }}>Pulihkan</button>}</div></td></tr>)}
    </tbody></table></div>{!versions.length && <p className="mute">Belum ada versi.</p>}{err && <p className="err">{err}</p>}</section>;
}
