"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FORMAT_LABEL, type StrategyPlan } from "@/lib/agents/strategy";
import { COPY_LABEL } from "./StrategyPanel";
import { SlotDrawer } from "./SlotDrawer";
type Slot = { id: string; client_id: string; publish_at: string; format: string; pillar: string | null; theme: string | null; title: string | null; status: string; copy_status: string; clients: { name: string } | { name: string }[] | null };
type Q = { id: string; client_id: string; publish_at: string; format: string; pillar: string | null; copy: { hook?: string; lint?: { level: string }[]; engine?: string } | null; clients: { name: string } | { name: string }[] | null };
async function get(url: string) { const r = await fetch(url); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const nm = (c: Slot["clients"]) => (Array.isArray(c) ? c[0] : c)?.name ?? "";
const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const wib = (d: string) => new Date(new Date(d).getTime() + 7 * 3600e3).toISOString().slice(0, 10);

/** Kalender konten (owner & tim yang ditugaskan): grid bulan, ringkasan strategi, antrean review copy, laci slot. */
export function CalendarBoard({ clients, month, clientId, isOwner }: { clients: { id: string; name: string }[]; month: string; clientId: string; isOwner: boolean }) {
  const router = useRouter();
  const [slots, setSlots] = useState<Slot[] | null>(null), [queue, setQueue] = useState<Q[]>([]), [plan, setPlan] = useState<StrategyPlan | null>(null), [open, setOpen] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const [y, m] = month.split("-").map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate(), first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const go = (p: Record<string, string>) => router.push(`?${new URLSearchParams({ month, ...(clientId ? { client: clientId } : {}), ...p })}`);
  const shift = (d: number) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };
  const load = async () => {
    setErr(null); const cq = clientId ? `&client=${clientId}` : "";
    try {
      const [a, b, s] = await Promise.all([get(`/api/calendar?from=${month}-01&to=${month}-${last}${cq}`), get(`/api/review-queue?${cq.slice(1)}`), clientId ? get(`/api/clients/${clientId}/strategy?period=${month}`) : Promise.resolve(null)]);
      setSlots(a.slots); setQueue(b.items); setPlan(s?.strategy?.plan ?? null);
    } catch (e) { setErr((e as Error).message); }
  };
  useEffect(() => { setSlots(null); load(); }, [month, clientId]); // eslint-disable-line
  const byDay: Record<string, Slot[]> = {}; (slots ?? []).forEach((s) => { (byDay[wib(s.publish_at)] ||= []).push(s); });
  const counts = (slots ?? []).reduce((a, s) => { a[s.copy_status] = (a[s.copy_status] ?? 0) + 1; return a; }, {} as Record<string, number>);
  return <>
    <div className="row" style={{ margin: "12px 0" }}>
      <select aria-label="Klien" value={clientId} onChange={(e) => go({ client: e.target.value })} style={{ width: "auto" }}><option value="">Semua klien</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <button className="btn ghost" onClick={() => go({ month: shift(-1) })}>←</button><b>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })}</b><button className="btn ghost" onClick={() => go({ month: shift(1) })}>→</button>
      <span className="small mute">{slots ? `${slots.length} slot · ${Object.entries(counts).map(([k, n]) => `${n} ${COPY_LABEL[k]?.[0].toLowerCase() ?? k}`).join(" · ")}` : ""}</span>
      {isOwner && clientId && <a className="small" href={`/dashboard/strategi?client=${clientId}&period=${month}`}>Atur strategi</a>}
    </div>
    {err && <p className="err">{err}</p>}
    <div className="grid split-31">
      <div className="grid">
        {clientId && <div className="card">{plan ? <><div className="row sp"><h3 style={{ margin: 0 }}>Strategi bulan ini</h3><span className="small mute">{plan.pillars.map((p) => `${p.name} ${p.share}%`).join(" · ")}</span></div>
          <ol className="small" style={{ margin: "8px 0 0", paddingLeft: 18 }}>{plan.weeks.map((w) => <li key={w.week}><b>Minggu {w.week}</b> ({w.start.slice(8)}–{w.end.slice(8)}): {w.theme}</li>)}</ol></>
          : <p className="mute small" style={{ margin: 0 }}>Belum ada strategi untuk bulan ini.{isOwner ? " Susun di halaman Strategi." : " Owner menyusunnya di halaman Strategi."}</p>}</div>}
        <div className="card cal"><div className="cal-grid">{DOW.map((d) => <div key={d} className="cal-h">{d}</div>)}
          {Array.from({ length: first }, (_, i) => <div key={"e" + i} className="cal-d off" />)}
          {Array.from({ length: last }, (_, i) => { const day = `${month}-${String(i + 1).padStart(2, "0")}`, it = byDay[day] ?? []; return <div key={day} className={`cal-d${it.length ? "" : " empty"}`}><span className="cal-n">{new Date(Date.UTC(y, m - 1, i + 1)).toLocaleDateString("id-ID", { weekday: "short", timeZone: "UTC" })} {i + 1}</span>
            {it.map((s) => <button key={s.id} className={`cal-ev cs-${s.copy_status}`} onClick={() => setOpen(s.id)} title={`${s.title ?? ""} · ${s.theme ?? ""}`}>
              <b>{new Date(s.publish_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}</b> {(FORMAT_LABEL as Record<string, string>)[s.format] ?? s.format}{!clientId && <> · {nm(s.clients)}</>}<br /><span>{s.pillar}</span></button>)}</div>; })}
        </div>{slots && !slots.length && <p className="mute small">Belum ada slot bulan ini. Slot muncul setelah strategi disetujui.</p>}
        <p className="hint">Warna = status copy: abu belum ada · kuning antre review · merah perlu revisi · hijau disetujui.</p></div>
      </div>
      <div className="card"><h3>Antrean review copy ({queue.length})</h3>
        {!queue.length ? <p className="mute small">Tidak ada copy yang menunggu review.</p> : <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>{queue.map((q) => { const errs = (q.copy?.lint ?? []).filter((l) => l.level === "error").length; return <li key={q.id} style={{ borderTop: "1px solid var(--line)", padding: "8px 0" }}>
          <button className="linklike" onClick={() => setOpen(q.id)}><b>{nm(q.clients)}</b> · {(FORMAT_LABEL as Record<string, string>)[q.format] ?? q.format} · {new Date(q.publish_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}</button>
          <div className="small mute">{q.copy?.hook || "(tanpa hook)"}</div>
          <div className="row" style={{ gap: 4 }}>{errs > 0 && <span className="tag bad">{errs} wajib dibenahi</span>}{q.copy?.engine === "template" && <span className="tag sim">template</span>}</div></li>; })}</ul>}
      </div>
    </div>
    {open && <SlotDrawer slotId={open} onClose={() => setOpen(null)} onChanged={load} />}
  </>;
}
