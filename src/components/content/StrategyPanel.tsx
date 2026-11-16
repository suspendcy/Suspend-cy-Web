"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { StrategyPlan } from "@/lib/agents/strategy";
import { FORMAT_LABEL } from "@/lib/agents/strategy";
type Strat = { id: string; period: string; plan: StrategyPlan; status: string; engine: string; spec_version: number | null; updated_at: string; approved_at: string | null } | null;
type Slot = { id: string; publish_at: string; format: string; pillar: string | null; theme: string | null; week: number | null; status: string; copy_status: string };
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
export const COPY_LABEL: Record<string, [string, string]> = { none: ["Belum ada copy", ""], draft: ["Draf", ""], review: ["Antre review", "warn"], changes: ["Perlu revisi", "bad"], approved: ["Copy disetujui", "ok"] };

/** Halaman Strategi: Agent Strategi menyusun rencana dari Creative Spec + kuota paket. Owner/tim menyunting, lalu menyetujui → Kalender. */
export function StrategyPanel({ clientId, period, hasSpec }: { clientId: string; period: string; hasSpec: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<{ strategy: Strat; quota: Record<string, number>; slots: Slot[] } | null>(null);
  const [shares, setShares] = useState<number[]>([]), [themes, setThemes] = useState<string[]>([]), [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  async function load() { const j = await api(`/api/clients/${clientId}/strategy?period=${period}`, "GET"); setData(j); setShares(j.strategy?.plan.pillars.map((p: { share: number }) => p.share) ?? []); setThemes(j.strategy?.plan.weeks.map((w: { theme: string }) => w.theme) ?? []); setDirty(false); }
  useEffect(() => { setData(null); setErr(null); load().catch((e) => setErr(e.message)); }, [clientId, period]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); await load(); setMsg(ok); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  if (!data) return <div className="card">{err ? <p className="err">{err}</p> : <p className="mute">Memuat strategi…</p>}</div>;
  const st = data.strategy, plan = st?.plan, total = shares.reduce((a, b) => a + (Number(b) || 0), 0), quotaTxt = Object.entries(data.quota).filter(([, n]) => n > 0).map(([f, n]) => `${n} ${(FORMAT_LABEL as Record<string, string>)[f] ?? f}`).join(" · ");
  return <div className="grid">
    <div className="card"><div className="row sp"><div><h2 style={{ margin: 0 }}>Strategi {new Date(period + "-01").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</h2>
      <p className="mute small" style={{ margin: 0 }}>Kuota paket: {quotaTxt || "belum ada (atur paket klien)"}{st ? ` · ${st.engine === "ai" ? "AI" : st.engine === "manual" ? "disunting" : "aturan"} · spec v${st.spec_version ?? "-"} · ${st.status === "approved" ? "disetujui" : "draf"}` : ""}</p></div>
      <div className="row">
        <button className="btn ghost" disabled={busy || !hasSpec} onClick={() => run(() => api(`/api/clients/${clientId}/strategy`, "POST", { period, force: true }), "Strategi disusun ulang dari Creative Spec")}>{st ? "Susun ulang" : "Susun strategi"}</button>
        {st && <button className="btn ghost" disabled={busy || !dirty || total !== 100} onClick={() => run(() => api(`/api/clients/${clientId}/strategy`, "PUT", { period, shares, themes }), "Suntingan tersimpan")}>Simpan suntingan</button>}
        {st && <button className="btn" disabled={busy || dirty} onClick={() => run(() => api(`/api/strategies/${st.id}/apply`, "POST"), "Kalender dibuat. Copywriter menulis draf per slot.")}>{st.status === "approved" ? "Terapkan ulang ke kalender" : "Setujui & buat kalender"}</button>}
      </div></div>
      {!hasSpec && <p className="sim-note">Creative Spec klien belum ada. Jalankan Intake & Style Resolver di halaman Klien dulu.</p>}
      {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    </div>
    {plan && <>
      <div className="grid g2">
        <div className="card"><h3>Pilar & porsi</h3>
          {plan.pillars.map((p, i) => <div key={p.name} className="row sp" style={{ padding: "6px 0", borderBottom: "1px solid var(--line)" }}><span><b>{p.name}</b><br /><span className="mute small">{p.goal} · {p.count} post</span></span>
            <span className="row" style={{ gap: 4 }}><input type="number" min={0} max={100} step={5} aria-label={`Porsi ${p.name}`} value={shares[i] ?? 0} onChange={(e) => { const a = [...shares]; a[i] = Number(e.target.value); setShares(a); setDirty(true); }} style={{ width: 72 }} />%</span></div>)}
          <p className={`small ${total === 100 ? "mute" : "err"}`}>Total {total}%{total !== 100 ? " — harus 100%" : ""}</p></div>
        <div className="card"><h3>Frekuensi & jadwal</h3>
          <table><tbody>{plan.frequency.map((f) => <tr key={f.format}><td>{FORMAT_LABEL[f.format]}</td><td>{f.per_month}/bulan</td><td className="mute">{f.per_week}</td></tr>)}</tbody></table>
          <p className="small">Hari posting: {plan.posting.days.join(", ")} · jam {plan.posting.times.join(" / ")} WIB</p><p className="hint">{plan.posting.note}</p></div>
      </div>
      <div className="card"><h3>Tema per minggu</h3>
        {plan.weeks.map((w, i) => <div key={w.week} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
          <label htmlFor={`wk${i}`} className="small" style={{ margin: 0 }}>Minggu {w.week} · {tgl(w.start)}–{tgl(w.end)} · fokus {w.focus_pillar}{w.moment ? ` · momen: ${w.moment}` : ""}</label>
          <input id={`wk${i}`} value={themes[i] ?? ""} onChange={(e) => { const a = [...themes]; a[i] = e.target.value; setThemes(a); setDirty(true); }} /></div>)}
        <ul className="small mute" style={{ marginBottom: 0 }}>{plan.rationale.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <div className="card"><h3>Slot ({plan.slots.length})</h3><p className="mute small">{st?.status === "approved" ? "Sudah diterapkan ke Kalender. Ubah tanggal/format per slot di Kalender." : "Pratinjau. Slot masuk Kalender setelah disetujui."}</p>
        <div className="tbl"><table><thead><tr><th>Tanggal</th><th>Format</th><th>Pilar</th><th>Minggu</th>{data.slots.length > 0 && <th>Copy</th>}</tr></thead><tbody>
          {(data.slots.length ? data.slots.map((s) => ({ key: s.id, date: s.publish_at, format: s.format, pillar: s.pillar, week: s.week, copy: s.copy_status })) : plan.slots.map((s, i) => ({ key: String(i), date: s.publish_at, format: s.format, pillar: s.pillar, week: s.week, copy: null as string | null })))
            .map((s) => <tr key={s.key}><td className="small">{tgl(s.date)} {new Date(s.date).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</td><td>{(FORMAT_LABEL as Record<string, string>)[s.format] ?? s.format}</td><td className="small">{s.pillar}</td><td className="small">{s.week ?? "–"}</td>
              {s.copy != null && <td><span className={`tag ${COPY_LABEL[s.copy]?.[1] ?? ""}`}>{COPY_LABEL[s.copy]?.[0] ?? s.copy}</span></td>}</tr>)}
        </tbody></table></div></div>
    </>}
    {!plan && hasSpec && <div className="card"><p className="mute">Belum ada strategi untuk bulan ini. Tekan “Susun strategi”.</p></div>}
  </div>;
}
