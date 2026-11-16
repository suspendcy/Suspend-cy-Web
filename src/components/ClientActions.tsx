"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
async function post(url: string, data: unknown) { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Something went wrong"); return j; }
/** Setujui / minta revisi untuk satu review gate (catatan wajib saat minta revisi). */
export function GateDecision({ id, round, limit }: { id: string; round: number; limit: number }) {
  const [note, setNote] = useState(""), [open, setOpen] = useState(false), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false), router = useRouter();
  const go = async (decision: string) => { setBusy(true); setErr(null); try { await post(`/api/review-gates/${id}/decision`, { decision, note }); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div>
    <div className="row"><button className="btn" disabled={busy} onClick={() => go("approved")}>Approve</button><button className="btn ghost" disabled={busy || round > limit} onClick={() => setOpen(!open)}>Request changes</button><span className="mute small">Revision {Math.min(round, limit)} of {limit}</span></div>
    {open && <div style={{ marginTop: 10 }}><textarea rows={3} value={note} onChange={(e) => { setNote(e.target.value); setErr(null); }} placeholder="Which part needs to change, and how would you like it?" />
      <button className="btn" style={{ marginTop: 8 }} disabled={busy || note.trim().length < 5} onClick={() => go("changes_requested")}>Send revision notes</button></div>}
    {err && <div className="err">{err}</div>}
  </div>;
}
/** Bayar: gateway (VA/QRIS) bila aktif, selalu ada opsi transfer manual dengan unggah bukti. */
export function PayButton({ invoiceId, gateway }: { invoiceId: string; gateway?: string | null }) {
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const go = async (method: string) => { setBusy(method); setErr(null); try { const j = await post("/api/payments/checkout", { invoice_id: invoiceId, method }); location.href = j.checkout_url; } catch (e) { setErr((e as Error).message); setBusy(null); } };
  return <span className="row" style={{ gap: 6 }}>
    {gateway && <button className="btn" disabled={!!busy} onClick={() => go("gateway")}>{busy === "gateway" ? "Preparing…" : "Pay (VA/QRIS)"}</button>}
    <button className={gateway ? "btn ghost" : "btn"} disabled={!!busy} onClick={() => go("manual")}>{busy === "manual" ? "Preparing…" : gateway ? "Manual transfer" : "Pay"}</button>
    {err && <span className="err"> {err}</span>}</span>;
}
