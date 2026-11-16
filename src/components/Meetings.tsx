"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
type M = { id: string; title: string; mode: string; starts_at: string; location: string | null; meet_url: string | null; status: string; calendar_event_id: string | null };
const fmt = (d: string) => new Date(d).toLocaleString("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";
/** Input datetime-local dianggap WIB (UTC+7), terlepas dari zona waktu perangkat. */
const wibToIso = (v: string) => new Date(`${v}:00+07:00`).toISOString();
async function api(url: string, method: string, data: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
export function Meetings({ clientId, items }: { clientId: string; items: M[] }) {
  const [f, setF] = useState({ when: "", dur: 45, mode: "online", location: "", meet_url: "", title: "Pitching" }), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const [edit, setEdit] = useState<string | null>(null), [newWhen, setNewWhen] = useState(""), router = useRouter();
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); router.refresh(); setEdit(null); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div>
    {items.filter((m) => m.status === "scheduled").map((m) => <div key={m.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
      <div className="row sp"><b>{m.title} · {fmt(m.starts_at)}</b><span className="tag">{m.mode}</span></div>
      <div className="small mute">{m.mode === "online" ? (m.meet_url ? <a href={m.meet_url} target="_blank" rel="noreferrer">{m.meet_url}</a> : "Tautan meeting sedang dibuat…") : m.location}{m.calendar_event_id ? " · ada di Google Calendar" : ""}</div>
      {edit === m.id ? <div className="row" style={{ marginTop: 8 }}><input type="datetime-local" value={newWhen} onChange={(e) => setNewWhen(e.target.value)} style={{ width: "auto" }} /><button className="btn" disabled={busy || !newWhen} onClick={() => run(() => api(`/api/meetings/${m.id}`, "PATCH", { starts_at: wibToIso(newWhen) }))}>Simpan jadwal baru</button><button className="btn ghost" onClick={() => setEdit(null)}>Batal</button></div>
        : <div className="row" style={{ marginTop: 8 }}><button className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => { setEdit(m.id); setNewWhen(""); }}>Ubah jadwal</button><button className="btn ghost" style={{ padding: "4px 10px" }} disabled={busy} onClick={() => run(() => api(`/api/meetings/${m.id}`, "PATCH", { status: "done" }))}>Selesai</button><button className="btn ghost" style={{ padding: "4px 10px" }} disabled={busy} onClick={() => { if (confirm("Batalkan jadwal ini? Klien akan menerima email pembatalan.")) run(() => api(`/api/meetings/${m.id}`, "PATCH", { status: "cancelled" })); }}>Batalkan</button></div>}
    </div>)}
    <h3 style={{ marginTop: 16 }}>Jadwalkan baru</h3>
    <div className="grid g3">
      <div><label htmlFor="mt">Judul</label><input id="mt" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
      <div><label htmlFor="mw">Tanggal & jam (WIB)</label><input id="mw" type="datetime-local" value={f.when} onChange={(e) => { setF({ ...f, when: e.target.value }); setErr(null); }} /></div>
      <div><label htmlFor="md">Durasi (menit)</label><input id="md" type="number" min={15} max={240} step={15} value={f.dur} onChange={(e) => setF({ ...f, dur: Number(e.target.value) })} /></div>
      <div><label htmlFor="mm">Cara</label><select id="mm" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="online">Online</option><option value="offline">Offline</option></select></div>
      {f.mode === "offline" ? <div style={{ gridColumn: "span 2" }}><label htmlFor="ml">Lokasi</label><input id="ml" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
        : <div style={{ gridColumn: "span 2" }}><label htmlFor="mu">Tautan meeting (kosongkan = dibuat otomatis bila Google Calendar aktif)</label><input id="mu" value={f.meet_url} onChange={(e) => setF({ ...f, meet_url: e.target.value })} placeholder="https://meet.google.com/…" /></div>}
    </div>
    {err && <p className="err">{err}</p>}
    <button className="btn" style={{ marginTop: 12 }} disabled={busy || !f.when} onClick={() => run(() => api(`/api/clients/${clientId}/meetings`, "POST", { title: f.title, starts_at: wibToIso(f.when), duration_min: f.dur, mode: f.mode, location: f.location, meet_url: f.meet_url }))}>Jadwalkan & kirim undangan</button>
    <p className="hint">Klien menerima email berisi undangan kalender (.ics) dan pesan WhatsApp disiapkan di antrean.</p>
  </div>;
}
