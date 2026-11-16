"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
async function send(url: string, method: string, data: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Something went wrong"); return j; }
const RATE = ["", "Unsatisfactory", "Fair", "Good", "Very good", "Excellent"];
const CHIPS = ["Clear and responsive communication", "The content truly feels like our brand", "Always on time", "Revisions were handled patiently", "Results showed up in our sales"];
const CONSENT: [string, string][] = [["named", "Yes, show my name and brand"], ["anon", "Yes, initials only (no full name)"], ["private", "Do not publish, for the Suspend-cy team only"]];
export const TESTI_STATUS: Record<string, string> = { pending: "Team only", waiting: "Shown once all content is live", approved: "Shown on website", hidden: "Not shown" };

/**
 * Form testimoni klien (tema terang). Dibuka saat klien mengirim bukti bayar / pembayaran lunas.
 * Tampil publik hanya bila klien mengizinkan DAN jadwal tayang periode itu sudah selesai.
 */
export function TestimonialForm({ clientId, invoiceId, defaults, projectDone, compact }: { clientId: string; invoiceId: string; defaults: { name: string; role: string }; projectDone: boolean; compact?: boolean }) {
  const router = useRouter();
  const [rate, setRate] = useState(0), [quote, setQuote] = useState(""), [name, setName] = useState(defaults.name), [role, setRole] = useState(defaults.role), [consent, setConsent] = useState("named");
  const [hl, setHl] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState<Record<string, string>>({}), [done, setDone] = useState<string | null>(null), [skip, setSkip] = useState(false);
  if (skip) return <p className="mute small">No problem. This form stays available in your portal whenever you are ready.</p>;
  if (done) return <div role="status"><p><b>Thank you for your feedback.</b></p><p className="small">{done === "pending" ? "As requested, your testimonial will only be read by our team." : done === "approved" ? "Your testimonial is now live on our website." : "Your testimonial will appear on our website once all content for this period is live. You can change your permission at any time from the portal."}</p></div>;
  const chip = (c: string) => { setHl(hl.includes(c) ? hl.filter((x) => x !== c) : [...hl, c].slice(0, 5)); if (!quote.includes(c)) setQuote((q) => (q.trim() ? q.trim().replace(/[.\s]*$/, ". ") : "") + c + "."); };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!rate) er.rate = "Please choose a rating from 1 to 5 stars.";
    if (quote.trim().length < 10) er.quote = "Please write at least 10 characters. One sentence is enough.";
    if (name.trim().length < 2) er.name = "Enter the name you would like displayed.";
    setErr(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { const r = await send("/api/testimonials", "POST", { client_id: clientId, invoice_id: invoiceId, name, role, quote, rating: rate, consent, highlights: hl }); setDone(r.status); router.refresh(); }
    catch (x) { setErr({ form: (x as Error).message }); }
    setBusy(false);
  }
  return <form onSubmit={submit} noValidate className="testi-form">
    {!compact && <p className="mute small">While we confirm your payment, we would love to hear about your experience so far. Honest feedback, including criticism, helps us improve.</p>}
    <fieldset className="tf-rate"><legend>Overall rating</legend>
      <div role="radiogroup" aria-label="Rating 1 to 5" className="row" style={{ gap: 2 }}>
        {[1, 2, 3, 4, 5].map((n) => <label key={n} className={`tf-star${n <= rate ? " on" : ""}`}><input type="radio" name="rate" value={n} checked={rate === n} onChange={() => { setRate(n); setErr({ ...err, rate: "" }); }} /><span aria-hidden="true">★</span><span className="sr">{n} stars, {RATE[n]}</span></label>)}
        <span className="small mute" style={{ marginLeft: 8 }}>{RATE[rate]}</span></div>
      {err.rate && <div className="err" role="alert">{err.rate}</div>}</fieldset>
    <label htmlFor="tfQ">Tell us a little</label>
    <div className="row" style={{ gap: 6, margin: "4px 0 6px" }} aria-label="Sentence ideas (optional)">{CHIPS.map((c) => <button type="button" key={c} className={`tf-chip${hl.includes(c) ? " on" : ""}`} onClick={() => chip(c)}>+ {c}</button>)}</div>
    <textarea id="tfQ" rows={4} maxLength={600} value={quote} onChange={(e) => { setQuote(e.target.value); if (e.target.value.trim().length >= 10) setErr({ ...err, quote: "" }); }} placeholder="e.g. The team is very responsive, and our feed looks much more polished. DM orders went up too." />
    <div className="small mute" style={{ textAlign: "right" }}>{quote.length}/600</div>
    {err.quote && <div className="err" role="alert">{err.quote}</div>}
    <div className="grid g2">
      <div><label htmlFor="tfN">Display name</label><input id="tfN" value={name} onChange={(e) => setName(e.target.value)} />{err.name && <div className="err" role="alert">{err.name}</div>}</div>
      <div><label htmlFor="tfR">Role & brand</label><input id="tfR" value={role} onChange={(e) => setRole(e.target.value)} /></div>
    </div>
    <fieldset style={{ marginTop: 10 }}><legend>May we show this on our website?</legend>
      {CONSENT.map(([v, l]) => <label key={v} className="chk2" style={{ display: "flex", gap: 8, margin: "4px 0" }}><input type="radio" name="consent" checked={consent === v} onChange={() => setConsent(v)} /> {l}</label>)}
      <p className="hint">{consent === "private" ? "Read by our team only." : projectDone ? "Shown as soon as it is submitted." : "Shown once all content for this period is live. You can withdraw permission at any time from the portal."}</p></fieldset>
    {err.form && <div className="err" role="alert">{err.form}</div>}
    <div className="row" style={{ marginTop: 12 }}><button className="btn" disabled={busy}>{busy ? "Sending…" : "Submit testimonial"}</button><button type="button" className="btn ghost" onClick={() => setSkip(true)}>Maybe later</button></div>
  </form>;
}

/** Testimoni yang sudah terkirim: status + ubah izin tampil (klien). */
export function TestimonialConsent({ id, status, consent }: { id: string; status: string; consent: string }) {
  const router = useRouter(), [v, setV] = useState(consent), [st, setSt] = useState(status), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const save = async (c: string) => { setBusy(true); setErr(null); try { const r = await send(`/api/testimonials/${id}`, "PATCH", { consent: c }); setV(c); setSt(r.status); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div><p className="small">Status: <span className={`tag ${st === "approved" ? "ok" : st === "hidden" ? "bad" : "warn"}`}>{TESTI_STATUS[st] ?? st}</span></p>
    <label htmlFor="tcC" className="small">Display permission</label>
    <select id="tcC" value={v} disabled={busy || st === "hidden"} onChange={(e) => save(e.target.value)} style={{ width: "auto" }}>{CONSENT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
    {err && <div className="err">{err}</div>}</div>;
}
