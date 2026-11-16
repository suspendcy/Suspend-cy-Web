"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PROFILE_FIELDS, get, set, cleanProfile, type BrandProfile } from "@/lib/agents/brand-profile";
import type { CreativeSpec } from "@/lib/agents/style-resolver";

type Intake = { brand_profile: BrandProfile; auto_profile: BrandProfile; overrides: Record<string, unknown>; sources: string[]; engine: string; status: string; needs_review: string[]; run_count: number; updated_at: string } | null;
type SpecRow = { id: string; version: number; spec: CreativeSpec; overrides: Record<string, unknown>; weight_client: number; source: string; notes: string | null; created_at: string } | null;
type Ver = { id: string; version: number; source: string; notes: string | null; weight_client: number | null; is_active: boolean; created_at: string };
type Props = { clientId: string; clientName: string; intake: Intake; spec: SpecRow; versions: Ver[]; ig: { source: string; username: string | null; fetched_at: string } | null; screenshots: number; engines: { ai: boolean; instagram_api: boolean }; compositions: string[]; gradings: string[] };
const jam = (d?: string | null) => (d ? new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–");
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }

/** Halaman Klien → Brand profile (hasil Intake) & Creative Spec (hasil Style Resolver). Owner & tim yang ditugaskan bisa mengedit. */
export function ClientStyle(p: Props) {
  const [tab, setTab] = useState<"profile" | "spec" | "brief" | "history">(p.spec ? "spec" : "profile");
  return <section className="card" style={{ marginBottom: 16 }}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Brand profile & Creative Spec</h2>
      <span className="mute small">Intake: {p.intake ? `${p.intake.engine === "ai" ? "AI" : p.intake.engine === "manual" ? "manual" : "aturan"} · ${jam(p.intake.updated_at)}` : "belum jalan"} · Spec: {p.spec ? `v${p.spec.version}` : "belum ada"}</span></div>
    <p className="mute small">Agent hilir (copywriter, desainer, videographer) hanya membaca Creative Spec. Ubah di sini bila hasil otomatis kurang tepat — suntingan Anda dikunci dan bertahan saat spec disusun ulang.</p>
    <nav className="hs-tabs" role="tablist">{([["profile", "1 · Brand profile (Intake)"], ["spec", "2 · Creative Spec"], ["brief", "Brief agen"], ["history", "Riwayat spec"]] as const).map(([k, l]) =>
      <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === "profile" && !!p.intake?.needs_review.length && <i>{p.intake.needs_review.length} cek</i>}{k === "spec" && !!p.spec?.spec.missing_inputs.length && <i>{p.spec.spec.missing_inputs.length} kurang</i>}</button>)}</nav>
    {tab === "profile" && <ProfileTab {...p} />}
    {tab === "spec" && <SpecTab {...p} />}
    {tab === "brief" && <BriefTab clientId={p.clientId} has={!!p.spec} />}
    {tab === "history" && <HistoryTab clientId={p.clientId} versions={p.versions} />}
  </section>;
}

function ProfileTab({ clientId, intake, ig, screenshots, engines }: Props) {
  const router = useRouter();
  const [prof, setProf] = useState<BrandProfile>(() => cleanProfile(intake?.brand_profile ?? {}));
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const manual = Object.keys(intake?.overrides ?? {}), needs = intake?.needs_review ?? [];
  const upd = (path: string, v: unknown) => { setProf((x) => set(x, path, v)); setDirty(true); setMsg(null); };
  async function run() { setBusy(true); setErr(null); try { await api(`/api/clients/${clientId}/intake`, "POST"); setMsg("Intake dijalankan. Hasil muncul dalam beberapa detik."); setTimeout(() => router.refresh(), 2500); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  async function save(unlock?: string[]) { setBusy(true); setErr(null); try { const j = await api(`/api/clients/${clientId}/brand-profile`, "PUT", { profile: prof, unlock, reviewed: true }); setDirty(false); setMsg(`Tersimpan (${j.manual_fields.length} field manual). Creative Spec disusun ulang.`); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  return <div>
    <div className="row" style={{ gap: 8, marginBottom: 8 }}>
      <span className="tag">{intake ? `Sumber: ${intake.sources.join(", ")}` : "Belum ada data Intake"}</span>
      <span className={`tag ${ig ? "ok" : "warn"}`}>{ig ? `IG @${ig.username ?? "?"} · ${ig.source === "graph_api" ? "API" : ig.source} · ${jam(ig.fetched_at)}` : engines.instagram_api ? "IG belum disambung klien" : "IG API belum diatur"}</span>
      {screenshots > 0 && <span className="tag">{screenshots} screenshot sosmed</span>}
      <span className={`tag ${engines.ai ? "ok" : "sim"}`}>{engines.ai ? "Engine AI aktif" : "Engine aturan (tanpa AI)"}</span>
    </div>
    {!engines.ai && <p className="sim-note">Tanpa AI, Intake mengisi dari form, brand kit, data IG, dan template lini bisnis. Bagian bertanda <b>cek</b> adalah tebakan — mohon dilengkapi. Screenshot hanya terbaca bila AI aktif.</p>}
    {!!needs.length && <p className="small">Perlu dicek: {needs.map((n) => <span key={n} className="tag warn" style={{ marginRight: 4 }}>{PROFILE_FIELDS.find((f) => f.path === n)?.label ?? n}</span>)}</p>}
    <div className="row" style={{ margin: "8px 0" }}><button className="btn ghost" disabled={busy} onClick={run}>Jalankan ulang Intake</button>
      <button className="btn" disabled={busy || !dirty} onClick={() => save()}>Simpan & susun ulang spec</button>
      {msg && <span className="small" role="status">{msg}</span>}{err && <span className="err">{err}</span>}</div>
    {prof.instagram.summary && <p className="mute small">Instagram: {prof.instagram.summary}{prof.instagram.top_formats.length ? ` Format: ${prof.instagram.top_formats.join(", ")}.` : ""}</p>}
    {PROFILE_FIELDS.map((f) => {
      const v = get(prof, f.path), isManual = manual.some((m) => m === f.path || m.startsWith(f.path + ".")), isNeed = needs.includes(f.path), id = "bp-" + f.path.replace(/\W/g, "-");
      return <div key={f.path} className="hs-field">
        <div className="row sp"><label htmlFor={id} className="hs-label" style={{ margin: 0 }}>{f.label}</label>
          <span className="row" style={{ gap: 6 }}>{isNeed && <span className="tag warn">cek</span>}{isManual && <><span className="tag ok">diedit manual</span><button className="btn ghost" style={{ padding: "2px 8px", fontSize: ".78rem" }} onClick={() => save(manual.filter((m) => m === f.path || m.startsWith(f.path + ".")))}>Kembalikan ke otomatis</button></>}</span></div>
        {f.hint && <div className="hint">{f.hint}</div>}
        {f.type === "text" && <input id={id} value={String(v ?? "")} onChange={(e) => upd(f.path, e.target.value)} />}
        {f.type === "textarea" && <textarea id={id} rows={2} value={String(v ?? "")} onChange={(e) => upd(f.path, e.target.value)} />}
        {f.type === "select" && <select id={id} value={String(v ?? "")} onChange={(e) => upd(f.path, e.target.value)}>{f.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        {f.type === "list" && <ListBox id={id} items={(v as string[]) ?? []} onChange={(x) => upd(f.path, x)} />}
        {f.type === "table" && <RowsBox rows={(v as Record<string, unknown>[]) ?? []} columns={f.columns!} onChange={(x) => upd(f.path, x)} />}
      </div>;
    })}
  </div>;
}

function ListBox({ id, items, onChange }: { id: string; items: string[]; onChange: (v: string[]) => void }) {
  return <div className="hs-list">{items.map((x, i) => <div key={i} className="hs-li" style={{ gridTemplateColumns: "18px 1fr auto" }}><span className="mute small">{i + 1}</span>
    <input id={i === 0 ? id : undefined} value={x} onChange={(e) => onChange(items.map((y, j) => (j === i ? e.target.value : y)))} aria-label={`Butir ${i + 1}`} />
    <button type="button" className="ib" aria-label="Hapus" onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button></div>)}
    <button type="button" className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => onChange([...items, ""])}>+ Tambah</button></div>;
}
function RowsBox({ rows, columns, onChange }: { rows: Record<string, unknown>[]; columns: { key: string; label: string; kind?: "bool" }[]; onChange: (v: Record<string, unknown>[]) => void }) {
  const setv = (i: number, k: string, v: unknown) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return <div className="hs-rows">{rows.map((r, i) => <fieldset key={i} className="hs-row"><legend className="small mute">Baris {i + 1}</legend>
    {columns.map((c) => <label key={c.key} className="hs-cell"><span>{c.label}</span>{c.kind === "bool"
      ? <input type="checkbox" style={{ width: "auto" }} checked={!!r[c.key]} onChange={(e) => setv(i, c.key, e.target.checked)} />
      : <input value={String(r[c.key] ?? "")} onChange={(e) => setv(i, c.key, e.target.value)} />}</label>)}
    <button type="button" className="ib" aria-label={`Hapus baris ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>×</button></fieldset>)}
    <button type="button" className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => onChange([...rows, Object.fromEntries(columns.map((c) => [c.key, c.kind === "bool" ? false : ""]))])}>+ Tambah baris</button></div>;
}

/** Field Creative Spec yang bisa diedit lewat form (sisanya lewat JSON lanjutan). */
const SPEC_EDIT: { path: string; label: string; type: "text" | "textarea" | "list" | "number" | "select"; group: string; opts?: "compo" | "grade" }[] = [
  { path: "locked_brand.tone.summary", label: "Tone", type: "textarea", group: "locked" }, { path: "locked_brand.tone.address", label: "Sapaan", type: "text", group: "locked" },
  { path: "locked_brand.claims.allowed", label: "Klaim boleh", type: "list", group: "locked" }, { path: "locked_brand.claims.forbidden", label: "Klaim dilarang", type: "list", group: "locked" },
  { path: "locked_brand.prohibitions", label: "Larangan klien", type: "list", group: "locked" }, { path: "locked_brand.keywords", label: "Kata kunci", type: "list", group: "locked" },
  { path: "signature_applied.always.whitespace_min_pct", label: "Ruang kosong minimal (%)", type: "number", group: "sig" },
  { path: "signature_applied.finishing.grading_preset", label: "Preset grading", type: "select", group: "sig", opts: "grade" },
  { path: "signature_applied.finishing.grading_strength", label: "Kekuatan grading", type: "text", group: "sig" },
  { path: "signature_applied.video.duration.max", label: "Durasi maksimal", type: "text", group: "sig" },
  { path: "reference_direction.mood", label: "Mood", type: "list", group: "ref" }, { path: "reference_direction.rule", label: "Aturan referensi", type: "textarea", group: "ref" }
];
function SpecTab({ clientId, clientName, spec: row, compositions, gradings }: Props) {
  const router = useRouter();
  const [s, setS] = useState<CreativeSpec | null>(row?.spec ?? null), [w, setW] = useState(row?.weight_client ?? row?.spec.weight.client ?? 70);
  const [dirty, setDirty] = useState(false), [json, setJson] = useState<string | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { setS(row?.spec ?? null); setDirty(false); }, [row?.id]); // eslint-disable-line
  const manual = Object.keys(row?.overrides ?? {});
  const compoSel = useMemo(() => (s?.signature_applied.compositions ?? []).map((c) => c.name), [s]);
  if (!s) return <div><p className="mute">Creative Spec belum ada. Spec tersusun otomatis setelah Intake selesai, atau susun sekarang.</p><ResolveBtn clientId={clientId} /></div>;
  const upd = (path: string, v: unknown) => { setS((x) => set(x!, path, v)); setDirty(true); setMsg(null); };
  async function save(extra: { unlock?: string[]; weight?: number; spec?: unknown } = {}) {
    setBusy(true); setErr(null);
    try { let body = { spec: s, ...extra }; if (json != null) { try { body = { ...body, spec: JSON.parse(json) }; } catch { throw new Error("JSON belum valid"); } }
      const j = await api(`/api/clients/${clientId}/creative-spec`, "PUT", body); setMsg(j.changed ? `Tersimpan sebagai v${j.version}` : "Tidak ada perubahan"); setDirty(false); setJson(null); router.refresh(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const L = s.locked_brand, G = s.signature_applied;
  return <div>
    {!!s.missing_inputs.length && <div className="card" style={{ borderColor: "var(--warn)", marginBottom: 12 }}><b>Data belum lengkap</b><ul className="small" style={{ margin: "6px 0 0" }}>{s.missing_inputs.map((m) => <li key={m}>{m}</li>)}</ul></div>}
    <div className="card" style={{ marginBottom: 12 }}>
      <label htmlFor="wslider" className="hs-label">Bobot gaya: {w}% {clientName} · {100 - w}% signature Suspend-cy</label>
      <input id="wslider" type="range" min={50} max={90} step={5} value={w} onChange={(e) => { setW(Number(e.target.value)); setMsg(null); }} />
      <div className="hint">Aturan struktur Suspend-cy (grid, safe zone, hierarki, ritme) selalu berlaku. Bobot mengatur komposisi khas, jumlah gaya transisi, kekuatan grading, dan motion.</div>
      <button className="btn ghost" style={{ marginTop: 8 }} disabled={busy || w === (row?.weight_client ?? 70)} onClick={() => save({ weight: w, spec: undefined })}>Terapkan bobot</button>
    </div>
    <div className="row" style={{ marginBottom: 10 }}>
      <button className="btn" disabled={busy || (!dirty && json == null)} onClick={() => save()}>Simpan sebagai versi baru</button>
      <ResolveBtn clientId={clientId} />
      <button className="btn ghost" onClick={() => setJson(json == null ? JSON.stringify(s, null, 2) : null)}>{json == null ? "Edit JSON lanjutan" : "Tutup JSON"}</button>
      {msg && <span className="small" role="status">{msg}</span>}{err && <span className="err">{err}</span>}
    </div>
    {!!manual.length && <p className="small">Diedit manual (bertahan saat disusun ulang): {manual.map((m) => <span key={m} className="tag ok" style={{ marginRight: 4 }}>{m} <button className="ib" style={{ width: 20, height: 20, border: 0 }} aria-label={`Kembalikan ${m} ke otomatis`} onClick={() => save({ unlock: [m], spec: undefined })}>×</button></span>)}</p>}
    {json != null ? <textarea aria-label="Creative Spec JSON" rows={24} value={json} onChange={(e) => setJson(e.target.value)} style={{ fontFamily: "ui-monospace,monospace", fontSize: ".8rem" }} /> : <div className="grid g2">
      <div className="card"><h3>locked_brand · milik klien</h3>
        <p className="small"><b>Logo:</b> {L.logo.mode === "text" ? `teks "${L.logo.wordmark ?? "-"}"` : L.logo.asset_id ? "file brand kit" : "belum ada"}</p>
        <p className="small"><b>Palet:</b> {L.palette ? Object.entries(L.palette).map(([k, v]) => <span key={k} style={{ marginRight: 8 }}><i className="hs-sw" style={{ background: v }} /> {k} {v}</span>) : "netral"}</p>
        <p className="small"><b>Font:</b> {[L.fonts.preset, L.fonts.heading, L.fonts.body].filter(Boolean).join(" · ") || "sans netral"}</p>
        <p className="small"><b>Produk:</b> {L.products.map((x) => x.name).join(", ") || "–"} · <b>Pilar:</b> {L.pillars.map((x) => x.name).join(", ") || "–"}</p>
        {SPEC_EDIT.filter((f) => f.group === "locked").map((f) => <SpecField key={f.path} f={f} v={get(s, f.path)} manual={manual.includes(f.path)} onChange={upd} />)}
        <p className="hint">Produk, audiens, pilar, dan kompetitor diubah di tab Brand profile.</p>
      </div>
      <div className="card"><h3>signature_applied · Suspend-cy</h3>
        <p className="small"><b>Intensitas:</b> {s.weight.intensity} · <b>Tempo:</b> {G.video.pacing.shot}/shot · <b>Durasi ideal:</b> {G.video.duration.ideal}</p>
        <label className="hs-label">Komposisi khas</label>
        <div className="row" role="group" aria-label="Komposisi">{compositions.map((n) => <label key={n} className="choice" data-on={compoSel.includes(n)} style={{ padding: "6px 10px" }}><input type="checkbox" checked={compoSel.includes(n)}
          onChange={() => { const all = s.signature_applied.compositions; const exists = compoSel.includes(n); upd("signature_applied.compositions", exists ? all.filter((c) => c.name !== n) : [...all, { name: n, when: "", how: "Lihat House Style bagian B" }]); }} />{n}</label>)}</div>
        {SPEC_EDIT.filter((f) => f.group === "sig").map((f) => <SpecField key={f.path} f={f} v={get(s, f.path)} manual={manual.includes(f.path)} onChange={upd} opts={f.opts === "grade" ? gradings : undefined} />)}
        <p className="hint">Grid, safe zone, hierarki tipografi, caption, motion, transisi, dan closing mengikuti House Style aktif (v{s.meta.house_style_version ?? "draf"}).</p>
      </div>
      <div className="card"><h3>reference_direction</h3>
        {SPEC_EDIT.filter((f) => f.group === "ref").map((f) => <SpecField key={f.path} f={f} v={get(s, f.path)} manual={manual.includes(f.path)} onChange={upd} />)}
        <ul className="small">{[...s.reference_direction.client_refs.map((r) => `${r.label} — ${r.take}`), ...s.reference_direction.house_refs.map((r) => `${r.title} — ${r.take}`)].map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
      <div className="card"><h3>quality_checklist</h3>
        {s.quality_checklist.map((g, gi) => <div key={g.group} style={{ marginBottom: 8 }}><b className="small">{g.group}</b>
          <ListBox id={`qc-${gi}`} items={g.items} onChange={(x) => upd(`quality_checklist`, s.quality_checklist.map((y, j) => (j === gi ? { ...y, items: x } : y)))} /></div>)}
      </div>
    </div>}
  </div>;
}
function SpecField({ f, v, manual, onChange, opts }: { f: (typeof SPEC_EDIT)[number]; v: unknown; manual: boolean; onChange: (p: string, v: unknown) => void; opts?: string[] }) {
  const id = "sp-" + f.path.replace(/\W/g, "-");
  return <div style={{ margin: "8px 0" }}><label htmlFor={id} className="small" style={{ fontWeight: 600 }}>{f.label} {manual && <span className="tag ok">manual</span>}</label>
    {f.type === "text" && <input id={id} value={String(v ?? "")} onChange={(e) => onChange(f.path, e.target.value)} />}
    {f.type === "number" && <input id={id} type="number" min={15} max={70} value={Number(v ?? 30)} onChange={(e) => onChange(f.path, Number(e.target.value))} />}
    {f.type === "textarea" && <textarea id={id} rows={2} value={String(v ?? "")} onChange={(e) => onChange(f.path, e.target.value)} />}
    {f.type === "select" && <select id={id} value={String(v ?? "")} onChange={(e) => onChange(f.path, e.target.value)}>{[...new Set([String(v ?? ""), ...(opts ?? [])])].filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>}
    {f.type === "list" && <ListBox id={id} items={(v as string[]) ?? []} onChange={(x) => onChange(f.path, x)} />}
  </div>;
}
function ResolveBtn({ clientId }: { clientId: string }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [m, setM] = useState<string | null>(null);
  return <span><button className="btn ghost" disabled={busy} onClick={async () => { setBusy(true); try { const j = await api(`/api/clients/${clientId}/creative-spec/resolve`, "POST"); setM(j.changed ? `Tersusun v${j.version}` : "Tidak ada perubahan"); router.refresh(); } catch (e) { setM((e as Error).message); } setBusy(false); }}>Susun ulang dari House Style & profil</button>{m && <span className="small"> {m}</span>}</span>;
}
function BriefTab({ clientId, has }: { clientId: string; has: boolean }) {
  const [role, setRole] = useState("design"), [t, setT] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!has) return; setT(null); setErr(null); api(`/api/clients/${clientId}/creative-spec/brief?role=${role}`, "GET").then((j) => setT(j.brief), (e) => setErr((e as Error).message)); }, [role, clientId, has]);
  if (!has) return <p className="mute">Brief tersedia setelah Creative Spec tersusun.</p>;
  return <div><div className="row">{[["copy", "Copywriter"], ["design", "Desainer"], ["video", "Videographer & editor"]].map(([k, l]) => <label key={k} className="choice" data-on={role === k}><input type="radio" checked={role === k} onChange={() => setRole(k)} />{l}</label>)}
    <button className="btn ghost" disabled={!t} onClick={() => navigator.clipboard?.writeText(t ?? "")}>Salin</button></div>
    {err ? <p className="err">{err}</p> : <pre className="hs-brief">{t ?? "Menyusun…"}</pre>}</div>;
}
function HistoryTab({ clientId, versions }: { clientId: string; versions: Ver[] }) {
  const [view, setView] = useState<{ version: number; spec: CreativeSpec } | null>(null);
  return <div><div className="tbl"><table><thead><tr><th>Versi</th><th>Sumber</th><th>Bobot</th><th>Catatan</th><th>Waktu</th><th /></tr></thead><tbody>
    {versions.map((v) => <tr key={v.id}><td>v{v.version} {v.is_active && <span className="tag ok">aktif</span>}</td><td className="small">{v.source === "manual" ? "manual" : "resolver"}</td><td className="small">{v.weight_client ?? "–"}:{v.weight_client ? 100 - v.weight_client : "–"}</td><td className="small">{v.notes ?? "–"}</td><td className="small">{jam(v.created_at)}</td>
      <td><button className="btn ghost" style={{ padding: "4px 10px" }} onClick={async () => { const j = await api(`/api/clients/${clientId}/creative-spec?version=${v.version}`, "GET"); setView({ version: v.version, spec: j.spec.spec }); }}>Lihat</button></td></tr>)}
  </tbody></table></div>{!versions.length && <p className="mute">Belum ada versi.</p>}
    {view && <><h3 style={{ marginTop: 12 }}>Isi v{view.version}</h3><pre className="hs-brief">{JSON.stringify(view.spec, null, 2)}</pre></>}</div>;
}
