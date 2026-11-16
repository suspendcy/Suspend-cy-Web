"use client";
import { useEffect, useState } from "react";
import { TESTI_STATUS } from "./TestimonialForm";
type T = { id: string; name: string; role: string | null; quote: string; rating: number | null; consent_mode: string; status: string; period: string | null; highlights: string[]; hidden_reason: string | null; created_at: string; clients: { name: string } | { name: string }[] | null };
const CONS: Record<string, string> = { named: "boleh dengan nama", anon: "boleh, inisial saja", private: "hanya untuk tim" };
/** Owner: tinjau testimoni. Isi tidak disunting — hanya sembunyikan / tampilkan lagi (tampil otomatis setelah jadwal tayang selesai). */
export function TestimonialAdmin() {
  const [list, setList] = useState<T[] | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState<string | null>(null);
  const load = async () => { try { const r = await fetch("/api/testimonials"); const j = await r.json(); if (!r.ok) throw new Error(j.error); setList(j.testimonials); } catch (e) { setErr((e as Error).message); } };
  useEffect(() => { load(); }, []);
  const act = async (id: string, action: string) => {
    const reason = action === "hide" ? prompt("Alasan disembunyikan (untuk catatan internal, opsional)") ?? "" : "";
    setBusy(id); setErr(null);
    try { const r = await fetch(`/api/testimonials/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, reason }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); await load(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };
  return <section className="card" style={{ marginTop: 16 }}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Testimoni klien</h2><a className="small" href="/testimoni" target="_blank" rel="noopener">Lihat halaman publik ↗</a></div>
    <p className="mute small">Klien menulis testimoni saat mengirim bukti bayar. Yang diizinkan tampil otomatis setelah semua konten periodenya tayang. Anda bisa menyembunyikannya, tapi tidak menyunting isinya.</p>
    {err && <p className="err">{err}</p>}
    {!list ? <p className="mute small">Memuat…</p> : !list.length ? <p className="mute small">Belum ada testimoni.</p> :
      <div className="grid g2">{list.map((t) => { const c = Array.isArray(t.clients) ? t.clients[0] : t.clients; return <div key={t.id} className="card">
        <div className="row sp"><span>{t.rating ? "★".repeat(t.rating) : ""}<span className="mute">{t.rating ? "★".repeat(5 - t.rating) : ""}</span></span><span className={`tag ${t.status === "approved" ? "ok" : t.status === "hidden" ? "bad" : "warn"}`}>{TESTI_STATUS[t.status] ?? t.status}</span></div>
        <blockquote style={{ margin: "8px 0" }}>“{t.quote}”</blockquote>
        <div className="small mute">{t.name}{t.role ? ` · ${t.role}` : ""} · {c?.name ?? "–"}{t.period ? ` · ${t.period}` : ""} · izin: {CONS[t.consent_mode] ?? t.consent_mode}</div>
        {t.hidden_reason && <div className="small mute">Disembunyikan: {t.hidden_reason}</div>}
        <div className="row" style={{ marginTop: 8 }}>{t.status === "hidden"
          ? <button className="btn ghost" disabled={busy === t.id || t.consent_mode === "private"} onClick={() => act(t.id, "show")}>Tampilkan lagi</button>
          : t.consent_mode !== "private" && <button className="btn ghost" disabled={busy === t.id} onClick={() => act(t.id, "hide")}>Sembunyikan</button>}</div>
      </div>; })}</div>}
  </section>;
}
