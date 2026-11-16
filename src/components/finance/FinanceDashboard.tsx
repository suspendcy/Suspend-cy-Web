"use client";
import { useEffect, useState } from "react";
import { DecidePayment } from "@/components/PaymentClient";
type One<T> = T | T[] | null;
const one = <T,>(x: One<T>): T | null => (Array.isArray(x) ? x[0] ?? null : x);
type Summary = { income: number; cost: number; cost_internal_excluded: number; profit: number; outstanding: number; anomalies_open: number; internal_clients: number; shares: { name: string; pct: number; amount: number }[]; clients: { client_id: string; name: string; invoiced: number; paid: number; outstanding: number; overdue: number; cost: number }[] };
type Inv = { id: string; number: string | null; title: string; total: number; status: string; source: string; period: string | null; issued_on: string | null; due_on: string | null; paid_at: string | null; clients: One<{ name: string }>; payments: { status: string; amount: number; paid_amount: number | null; provider: string; method: string | null }[]; invoice_reminders: { kind: string; sent_at: string }[] };
type Data = { period: string; summary: Summary; invoices: Inv[]; anomalies: { id: string; kind: string; expected: number | null; actual: number | null; detail: string | null; created_at: string; invoices: One<{ number: string }>; clients: One<{ name: string }> }[];
  pending: { id: string; amount: number; claimed_at: string | null; proof_url: string | null; proof_read: never; invoices: One<{ number: string; title: string; clients: One<{ name: string }> }> }[];
  costs: { id: string; spent_on: string; kind: string; payee: string | null; amount: number; note: string | null; profiles: One<{ full_name: string }>; clients: One<{ name: string }> }[];
  members: { id: string; full_name: string; job_role: string | null }[]; clients: { id: string; name: string; internal_no_fee: boolean }[]; settings: { shares?: { name: string; pct: number }[]; reminder_days?: number[]; due_days?: number }; gateway: string };
const rp = (n: number | null | undefined) => "Rp" + Math.round(Number(n ?? 0)).toLocaleString("id-ID");
const tg = (d: string | null) => (d ? new Date(d.length === 10 ? d + "T00:00:00+07:00" : d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Jakarta" }) : "–");
const AN: Record<string, string> = { underpaid: "Kurang bayar", overpaid: "Lebih bayar", duplicate: "Bayar dobel", late: "Telat", unknown_ref: "Referensi tak dikenal", proof_mismatch: "Nominal bukti beda", expired: "Sesi kedaluwarsa" };
const KIND: Record<string, string> = { fee_proyek: "Fee proyek", gaji: "Gaji", freelance: "Freelance", tools: "Tools/langganan", operasional: "Operasional", iklan: "Iklan", lainnya: "Lainnya" };
const REM: Record<string, string> = { due_soon: "H-3", due: "H0", overdue_3: "H+3", overdue_7: "H+7", manual: "manual" };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }

/** Halaman Keuangan (owner): ringkasan, pemasukan per klien, invoice & pengingat, konfirmasi transfer, anomali, biaya tim, bagi hasil. */
export function FinanceDashboard() {
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  const [period, setPeriod] = useState(now), [d, setD] = useState<Data | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const [cost, setCost] = useState({ kind: "freelance", member_id: "", payee: "", client_id: "", amount: "", note: "", spent_on: "" }), [shares, setShares] = useState<{ name: string; pct: number }[]>([]), [res, setRes] = useState<Record<string, string>>({});
  const load = () => api(`/api/finance/summary?period=${period}`).then((j: Data) => { setD(j); setShares(j.settings.shares ?? []); }).catch((e) => setErr(e.message));
  useEffect(() => { setD(null); load(); }, [period]); // eslint-disable-line
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(null); setMsg(null); try { await fn(); setMsg(ok); await load(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  if (!d) return <div className="card">{err ? <p className="err">{err}</p> : <p className="mute">Memuat keuangan…</p>}</div>;
  const S = d.summary, totalPct = shares.reduce((a, s) => a + Number(s.pct || 0), 0), yearly = period.length === 4;
  const sisa = (i: Inv) => Number(i.total) - i.payments.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.paid_amount ?? p.amount), 0);
  return <div className="grid fin">
    <div className="row sp"><div className="row">
      <label className="small" htmlFor="fin-p">Periode</label>
      {yearly ? <input id="fin-p" type="number" min={2024} max={2100} value={period} onChange={(e) => setPeriod(e.target.value)} style={{ width: 100 }} /> : <input id="fin-p" type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} style={{ width: "auto" }} />}
      <button className="btn ghost" onClick={() => setPeriod(yearly ? now : now.slice(0, 4))}>{yearly ? "Per bulan" : "Setahun"}</button></div>
      <span className={`tag ${d.gateway === "manual" ? "sim" : "ok"}`}>{d.gateway === "manual" ? "Pembayaran: transfer/QRIS manual (gateway belum aktif)" : `Gateway: ${d.gateway} · VA (QRIS sesuai pengaturan)`}</span></div>
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}
    <div className="fin-kpi">
      <div className="card"><span className="mute small">Pemasukan</span><b>{rp(S.income)}</b></div>
      <div className="card"><span className="mute small">Biaya tim & operasional</span><b>{rp(S.cost)}</b></div>
      <div className="card"><span className="mute small">Laba untuk dibagi</span><b className={S.profit < 0 ? "neg" : ""}>{rp(S.profit)}</b></div>
      <div className="card"><span className="mute small">Piutang (semua periode)</span><b>{rp(S.outstanding)}</b></div>
      <div className="card"><span className="mute small">Anomali terbuka</span><b className={S.anomalies_open ? "neg" : ""}>{S.anomalies_open}</b></div>
    </div>
    <p className="hint" style={{ margin: 0 }}>Klien internal tanpa fee ({S.internal_clients}) tidak ditagih dan tidak masuk pemasukan, biaya per klien, maupun bagi hasil.{S.cost_internal_excluded ? ` Biaya untuk klien internal ${rp(S.cost_internal_excluded)} dicatat terpisah.` : ""}</p>

    {!!d.pending.length && <section className="card"><h2>Konfirmasi transfer manual ({d.pending.length})</h2><p className="mute small">Agent Finance membaca nominal di bukti (bila AI aktif). Cocokkan dengan mutasi rekening, lalu konfirmasi nominal yang benar-benar masuk.</p>
      <div className="tbl"><table><thead><tr><th>Invoice</th><th>Tagihan</th><th>Bukti</th><th>Konfirmasi</th></tr></thead><tbody>{d.pending.map((p) => { const inv = one(p.invoices); return <tr key={p.id}>
        <td>{inv?.number}<div className="mute small">{one(inv?.clients ?? null)?.name} · {inv?.title}</div>{p.claimed_at ? <span className="tag warn">Klien sudah bayar {tg(p.claimed_at)}</span> : <span className="tag">Belum ada klaim</span>}</td>
        <td>{rp(p.amount)}</td><td>{p.proof_url ? <a href={p.proof_url} target="_blank" rel="noreferrer">Lihat bukti</a> : <span className="mute small">–</span>}</td>
        <td><DecidePayment id={p.id} expected={Number(p.amount)} read={p.proof_read} /></td></tr>; })}</tbody></table></div></section>}

    {!!d.anomalies.length && <section className="card"><h2>Anomali pembayaran</h2><div className="tbl"><table><thead><tr><th>Jenis</th><th>Klien · invoice</th><th>Seharusnya</th><th>Masuk</th><th>Keterangan</th><th>Selesaikan</th></tr></thead><tbody>{d.anomalies.map((a) => <tr key={a.id}>
      <td><span className={`tag ${a.kind === "late" || a.kind === "expired" ? "warn" : "bad"}`}>{AN[a.kind] ?? a.kind}</span></td><td className="small">{one(a.clients)?.name ?? "–"} · {one(a.invoices)?.number ?? "–"}</td>
      <td>{a.expected != null ? rp(a.expected) : "–"}</td><td>{a.actual != null ? rp(a.actual) : "–"}</td><td className="small">{a.detail}</td>
      <td><input aria-label="Catatan penyelesaian" placeholder="mis. sisa ditagih bulan depan" value={res[a.id] ?? ""} onChange={(e) => setRes({ ...res, [a.id]: e.target.value })} style={{ minWidth: 160 }} />
        <div className="row" style={{ gap: 4, marginTop: 4 }}><button className="btn ghost" style={{ padding: "2px 10px" }} disabled={busy || (res[a.id] ?? "").trim().length < 3} onClick={() => run(() => api(`/api/finance/anomalies/${a.id}`, "POST", { status: "resolved", note: res[a.id] }), "Anomali diselesaikan")}>Selesai</button>
          <button className="btn ghost" style={{ padding: "2px 10px" }} disabled={busy || (res[a.id] ?? "").trim().length < 3} onClick={() => run(() => api(`/api/finance/anomalies/${a.id}`, "POST", { status: "ignored", note: res[a.id] }), "Anomali diabaikan")}>Abaikan</button></div></td></tr>)}</tbody></table></div></section>}

    <section className="card"><h2>Pemasukan per klien</h2>{!S.clients.length ? <p className="mute">Belum ada invoice terbit.</p> :
      <div className="tbl"><table><thead><tr><th>Klien</th><th>Ditagih</th><th>Diterima</th><th>Biaya terkait</th><th>Margin</th><th>Piutang</th></tr></thead><tbody>{S.clients.map((c) => <tr key={c.client_id}>
        <td>{c.name}</td><td>{rp(c.invoiced)}</td><td>{rp(c.paid)}</td><td>{rp(c.cost)}</td><td className={c.paid - c.cost < 0 ? "neg" : ""}>{rp(c.paid - c.cost)}</td>
        <td>{c.outstanding > 0 ? <>{rp(c.outstanding)}{c.overdue > 0 && <span className="tag bad" style={{ marginLeft: 6 }}>{c.overdue} telat</span>}</> : "–"}</td></tr>)}</tbody></table></div>}</section>

    <section className="card"><h2>Invoice</h2><p className="mute small">Invoice otomatis terbit saat klien menyetujui feed (paket bulanan) atau hasil proyek. Pengingat terjadwal {(d.settings.reminder_days ?? [-3, 0, 3, 7]).map((x) => (x < 0 ? `H${x}` : x === 0 ? "H0" : `H+${x}`)).join(", ")} lewat email & WhatsApp, berhenti sendiri saat lunas.</p>
      <div className="tbl"><table><thead><tr><th>Nomor</th><th>Klien</th><th>Total</th><th>Sisa</th><th>Jatuh tempo</th><th>Status</th><th>Pengingat</th><th /></tr></thead><tbody>{d.invoices.map((i) => { const s = sisa(i), late = i.status === "issued" && i.due_on && i.due_on < new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); return <tr key={i.id}>
        <td>{i.number ?? <span className="mute">draf</span>}<div className="mute small">{i.title}{i.source === "auto" ? " · otomatis" : ""}</div></td><td className="small">{one(i.clients)?.name}</td><td>{rp(i.total)}</td>
        <td>{i.status === "paid" ? "–" : rp(s)}</td><td className={late ? "neg" : ""}>{tg(i.due_on)}</td>
        <td><span className={`tag ${i.status === "paid" ? "ok" : late ? "bad" : i.status === "draft" ? "" : "warn"}`}>{i.status === "paid" ? `Lunas ${tg(i.paid_at)}` : i.status === "issued" ? (late ? "Telat" : "Terbit") : i.status === "draft" ? "Draf" : i.status}</span>
          {i.payments.filter((p) => p.status === "paid").map((p, k) => <div key={k} className="mute small">{p.provider}{p.method ? ` · ${p.method}` : ""}</div>)}</td>
        <td className="small">{i.invoice_reminders.map((r) => REM[r.kind] ?? r.kind).join(", ") || "–"}</td>
        <td className="row" style={{ gap: 4, flexWrap: "nowrap" }}>{i.status === "draft" && <button className="btn ghost" style={{ padding: "2px 10px" }} disabled={busy} onClick={() => run(() => api(`/api/invoices/${i.id}/issue`, "POST"), "Invoice diterbitkan")}>Terbitkan</button>}
          {i.status === "issued" && <button className="btn ghost" style={{ padding: "2px 10px" }} disabled={busy} onClick={() => run(() => api(`/api/invoices/${i.id}/remind`, "POST"), "Pengingat dikirim")}>Ingatkan</button>}
          {i.status !== "paid" && <button className="btn ghost" style={{ padding: "2px 10px" }} disabled={busy} onClick={() => { const r = prompt("Alasan membatalkan invoice ini?"); if (r) run(() => api(`/api/invoices/${i.id}/void`, "POST", { reason: r }), "Invoice dibatalkan"); }}>Batalkan</button>}</td></tr>; })}</tbody></table></div></section>

    <div className="grid split-21">
      <section className="card"><h2>Biaya tim & operasional</h2>
        <div className="grid g2">
          <div><label htmlFor="c-k">Jenis</label><select id="c-k" value={cost.kind} onChange={(e) => setCost({ ...cost, kind: e.target.value })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label htmlFor="c-a">Nominal</label><input id="c-a" type="number" value={cost.amount} onChange={(e) => setCost({ ...cost, amount: e.target.value })} /></div>
          <div><label htmlFor="c-m">Anggota tim</label><select id="c-m" value={cost.member_id} onChange={(e) => setCost({ ...cost, member_id: e.target.value })}><option value="">— bukan anggota —</option>{d.members.map((m) => <option key={m.id} value={m.id}>{m.full_name || "Tanpa nama"}{m.job_role ? ` · ${m.job_role}` : ""}</option>)}</select></div>
          <div><label htmlFor="c-p">atau penerima lain</label><input id="c-p" value={cost.payee} onChange={(e) => setCost({ ...cost, payee: e.target.value })} placeholder="mis. Canva, fotografer lepas" /></div>
          <div><label htmlFor="c-c">Untuk klien (opsional)</label><select id="c-c" value={cost.client_id} onChange={(e) => setCost({ ...cost, client_id: e.target.value })}><option value="">Umum / agensi</option>{d.clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.internal_no_fee ? " (internal)" : ""}</option>)}</select></div>
          <div><label htmlFor="c-d">Tanggal</label><input id="c-d" type="date" value={cost.spent_on} onChange={(e) => setCost({ ...cost, spent_on: e.target.value })} /></div>
        </div>
        <label htmlFor="c-n">Catatan</label><input id="c-n" value={cost.note} onChange={(e) => setCost({ ...cost, note: e.target.value })} />
        <button className="btn" style={{ marginTop: 8 }} disabled={busy || !(Number(cost.amount) > 0) || (!cost.member_id && !cost.payee.trim())} onClick={() => run(() => api("/api/finance/costs", "POST", { ...cost, amount: Number(cost.amount) }), "Biaya dicatat").then(() => setCost({ ...cost, amount: "", note: "", payee: "" }))}>Catat biaya</button>
        {!!d.costs.length && <div className="tbl" style={{ marginTop: 12 }}><table><tbody>{d.costs.map((c) => <tr key={c.id}><td className="small">{tg(c.spent_on)}</td><td>{KIND[c.kind]}<div className="mute small">{one(c.profiles)?.full_name ?? c.payee}{one(c.clients) ? ` · ${one(c.clients)!.name}` : ""}{c.note ? ` · ${c.note}` : ""}</div></td><td>{rp(c.amount)}</td>
          <td><button className="btn ghost" style={{ padding: "2px 8px" }} aria-label="Hapus biaya" onClick={() => run(() => api(`/api/finance/costs/${c.id}`, "DELETE"), "Biaya dihapus")}>✕</button></td></tr>)}</tbody></table></div>}
      </section>
      <section className="card"><h2>Bagi hasil</h2>
        <p className="mute small">Dari laba {yearly ? "tahun" : "bulan"} ini ({rp(S.profit)}). {S.profit <= 0 ? "Belum ada laba untuk dibagi." : ""}</p>
        <table><tbody>{S.shares.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.pct}%</td><td><b>{rp(s.amount)}</b></td></tr>)}</tbody></table>
        <details style={{ marginTop: 10 }}><summary className="small">Ubah porsi</summary>
          {shares.map((s, i) => <div key={i} className="row" style={{ gap: 6, marginTop: 6 }}><input aria-label="Nama penerima" value={s.name} onChange={(e) => setShares(shares.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
            <input aria-label="Persen" type="number" value={s.pct} onChange={(e) => setShares(shares.map((x, k) => (k === i ? { ...x, pct: Number(e.target.value) } : x)))} style={{ width: 80 }} />%</div>)}
          <div className="row" style={{ marginTop: 6 }}><button className="btn ghost" onClick={() => setShares([...shares, { name: "", pct: 0 }])}>+ Penerima</button>
            <button className="btn" disabled={busy || Math.abs(totalPct - 100) > 0.01} onClick={() => run(() => api("/api/finance/settings", "PUT", { ...d.settings, shares }), "Porsi bagi hasil disimpan")}>Simpan ({totalPct}%)</button></div></details>
      </section>
    </div>
  </div>;
}
