"use client";
import { useEffect, useMemo, useState } from "react";
import { validateRegistration, type Registration } from "@/lib/validation";
import { supabaseBrowser } from "@/lib/supabase/browser";
type Svc = { id: string; kind: string; name: string; category: string; description: string };
const BIZ = ["Food & beverage", "Fashion", "Beauty & personal care", "Health", "Education", "Retail & wholesale", "Decor & events", "Property", "Professional services", "Technology", "Community / foundation", "Other"];
const KEY = "spc-daftar-v1";
const Err = ({ m }: { m?: string }) => m ? <div className="err" role="alert">{m}</div> : null;
export function RegistrationForm({ services }: { services: Svc[] }) {
  const [r, setR] = useState<Partial<Registration>>({ services: [], footage_links: [""] });
  const [step, setStep] = useState(1), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; ref: string } | null>(null), [otp, setOtp] = useState(""), [dev, setDev] = useState<string | null>(null);
  const [verified, setVerified] = useState(false), [msg, setMsg] = useState<string | null>(null), [linkSent, setLinkSent] = useState(false);
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setR(JSON.parse(s)); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch {} }, [r]);
  const set = <K extends keyof Registration>(k: K, v: Registration[K]) => { setR((p) => ({ ...p, [k]: v })); setErrs((e) => { const n = { ...e }; delete n[k as string]; return n; }); };
  const picked = useMemo(() => services.filter((s) => r.services?.includes(s.id)), [services, r.services]);
  const onlySatuan = picked.length > 0 && picked.every((s) => s.kind === "satuan");
  useEffect(() => { if (r.intake_path === "footage" && !onlySatuan) set("intake_path", undefined as never); }, [onlySatuan]); // eslint-disable-line
  function next() { const e = validateRegistration(r, step); const only = Object.fromEntries(Object.entries(e).filter(([k]) => fieldsOf(step).includes(k))); setErrs(only); if (!Object.keys(only).length) setStep(step + 1); }
  async function submit() {
    const e = validateRegistration(r, 4); setErrs(e); if (Object.keys(e).length) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/registrations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) { setErrs(j.fields ?? {}); setMsg(j.error ?? "Could not submit. Please try again in a moment."); return; }
    setDone(j); try { localStorage.removeItem(KEY); } catch {}
    sendCode(j);
  }
  async function sendCode(d = done) { if (!d) return; const res = await fetch(`/api/registrations/${d.id}/verify`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "send", ref: d.ref }) }); const j = await res.json(); setDev(j.devCode ?? null); setMsg(j.message ?? j.error ?? null); }
  async function confirm() { if (!done) return; setBusy(true); const res = await fetch(`/api/registrations/${done.id}/verify`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "confirm", ref: done.ref, code: otp }) }); const j = await res.json(); setBusy(false); if (res.ok) { setVerified(true); setMsg(null); } else setMsg(j.error); }
  async function magic() { const { error } = await supabaseBrowser().auth.signInWithOtp({ email: String(r.email), options: { emailRedirectTo: `${location.origin}/auth/callback?next=/portal` } }); if (error) setMsg("The link could not be sent: " + error.message); else setLinkSent(true); }

  if (done) return <div className="card" style={{ marginTop: 20 }}>
    <span className="tag ok">Submitted</span><h2 style={{ marginTop: 10 }}>Thank you, {r.pic_name?.split(" ")[0]}!</h2>
    <p>Your registration number is <b>{done.ref}</b>. Our team will contact you via WhatsApp within 2 business hours.</p>
    {!verified ? <>
      <h3>Verify your contact</h3><p className="mute small">Enter the 6-digit code we sent so we can confirm your number and email are active.</p>
      {dev && <p className="sim-note">Test mode (dummy provider): your code is <b>{dev}</b>. In production the code is sent via WhatsApp/email.</p>}
      <div className="row"><input inputMode="numeric" maxLength={6} value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "")); setMsg(null); }} style={{ maxWidth: 160 }} aria-label="Verification code" />
        <button className="btn" disabled={otp.length !== 6 || busy} onClick={confirm}>Verify</button><button className="btn ghost" onClick={() => sendCode()}>Resend</button></div>
    </> : <>
      <p><span className="tag ok">Contact verified</span></p>
      <h3>Next step: brand kit</h3><p className="mute small">Sign in to the portal with {r.email} to upload your logo, colour palette, and references. You can also do this later.</p>
      {linkSent ? <p>A sign-in link has been sent to your email. Please check your inbox (and spam folder).</p> : <button className="btn" onClick={magic}>Send portal sign-in link</button>}
    </>}
    {msg && <p className="hint">{msg}</p>}
  </div>;

  const sv = (kind: string) => services.filter((s) => s.kind === kind).map((s) => {
    const on = !!r.services?.includes(s.id);
    return <label key={s.id} className="choice" data-on={on}><input type="checkbox" checked={on} onChange={() => set("services", on ? r.services!.filter((x) => x !== s.id) : [...(r.services ?? []), s.id])} />
      <span><b>{s.name}</b><br /><span className="mute small">{s.description}</span></span></label>;
  });
  return <div>
    <div className="steps" aria-label={`Step ${step} of 4`}>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
    <p className="mute small">Step {step} of 4 · {["PIC & brand", "Services", "How to start", "Review & submit"][step - 1]}</p>
    <div className="card">
      {step === 1 && <>
        <label htmlFor="pic">PIC name</label><input id="pic" value={r.pic_name ?? ""} onChange={(e) => set("pic_name", e.target.value)} autoComplete="name" /><Err m={errs.pic_name} />
        <label htmlFor="brand">Brand / business name</label><input id="brand" value={r.brand ?? ""} onChange={(e) => set("brand", e.target.value)} /><Err m={errs.brand} />
        <label htmlFor="biz">Business type</label><select id="biz" value={r.business_type ?? ""} onChange={(e) => set("business_type", e.target.value)}><option value="">Select…</option>{BIZ.map((b) => <option key={b}>{b}</option>)}</select><Err m={errs.business_type} />
        <div className="grid g2"><div><label htmlFor="em">Email</label><input id="em" type="email" value={r.email ?? ""} onChange={(e) => set("email", e.target.value)} autoComplete="email" /><Err m={errs.email} /><div className="hint">Final files will be sent here.</div></div>
          <div><label htmlFor="wa">WhatsApp</label><input id="wa" inputMode="tel" value={r.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="0812…" /><Err m={errs.whatsapp} /></div></div>
        <label htmlFor="ig">Brand Instagram (optional)</label><input id="ig" value={r.instagram ?? ""} onChange={(e) => set("instagram", e.target.value)} placeholder="@yourbrand" />
      </>}
      {step === 2 && <>
        <h3>Packages</h3><div className="grid">{sv("paket")}</div>
        <h3 style={{ marginTop: 20 }}>Individual services</h3><p className="mute small">Need just one deliverable? Choose here.</p><div className="grid">{sv("satuan")}</div><Err m={errs.services} />
      </>}
      {step === 3 && <>
        <p className="mute small" style={{ marginTop: 0 }}>How would you like to start?</p>
        <div className="grid">{([["online", "Online pitching", "A 30–45 minute video call; we will send the meeting link."], ["offline", "In-person pitching", "Meet in person in your city or at our studio."], ["footage", "Send footage directly", onlySatuan ? "No pitching needed. Ideal for video editing or one-off design work." : "Only for individual services. Select individual services only in step 2."]] as const).map(([k, t, d]) =>
          <label key={k} className="choice" data-on={r.intake_path === k} style={k === "footage" && !onlySatuan ? { opacity: .55 } : undefined}><input type="radio" name="path" disabled={k === "footage" && !onlySatuan} checked={r.intake_path === k} onChange={() => set("intake_path", k)} /><span><b>{t}</b><br /><span className="mute small">{d}</span></span></label>)}</div><Err m={errs.intake_path} />
        {(r.intake_path === "online" || r.intake_path === "offline") && <div className="grid g2">
          <div><label htmlFor="pd">Preferred date</label><input id="pd" type="date" value={r.pitch_date ?? ""} onChange={(e) => set("pitch_date", e.target.value)} /></div>
          <div><label htmlFor="pt">Time (WIB)</label><input id="pt" type="time" value={r.pitch_time ?? ""} onChange={(e) => set("pitch_time", e.target.value)} /></div>
          {r.intake_path === "offline" && <div><label htmlFor="city">City / area</label><input id="city" value={r.city ?? ""} onChange={(e) => set("city", e.target.value)} /><Err m={errs.city} /></div>}
          <p className="hint" style={{ gridColumn: "1/-1" }}>Our team will confirm an available slot with you.</p></div>}
        {r.intake_path === "footage" && <>
          <label>Footage / file links</label>
          {(r.footage_links ?? [""]).map((l, i) => <input key={i} style={{ marginBottom: 6 }} value={l} placeholder="https://drive.google.com/…" onChange={(e) => { const a = [...(r.footage_links ?? [""])]; a[i] = e.target.value; set("footage_links", a); }} />)}
          <button type="button" className="btn ghost" onClick={() => set("footage_links", [...(r.footage_links ?? []), ""])}>+ Add another link</button><Err m={errs.footage_links} />
          <label htmlFor="brief">What needs to be done?</label><textarea id="brief" rows={4} value={r.brief ?? ""} onChange={(e) => set("brief", e.target.value)} placeholder="Example: cut into 3 Reels of 30 seconds, warm colour grade, with subtitles." /><Err m={errs.brief} />
          <label htmlFor="dl">Deadline (optional)</label><input id="dl" type="date" value={r.deadline ?? ""} onChange={(e) => set("deadline", e.target.value)} />
        </>}
      </>}
      {step === 4 && <>
        <dl className="small" style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 6, margin: 0 }}>
          <dt className="mute">PIC</dt><dd style={{ margin: 0 }}>{r.pic_name} · {r.whatsapp}</dd><dt className="mute">Brand</dt><dd style={{ margin: 0 }}>{r.brand} ({r.business_type})</dd>
          <dt className="mute">Email</dt><dd style={{ margin: 0 }}>{r.email}</dd><dt className="mute">Services</dt><dd style={{ margin: 0 }}>{picked.map((p) => p.name).join(", ")}</dd>
          <dt className="mute">How to start</dt><dd style={{ margin: 0 }}>{{ online: "Online pitching", offline: `In-person pitching · ${r.city ?? ""}`, footage: "Send footage" }[r.intake_path ?? "online"]}</dd></dl>
        <label className="choice" data-on={!!r.agree} style={{ marginTop: 16 }}><input type="checkbox" checked={!!r.agree} onChange={(e) => set("agree", e.target.checked)} /><span className="small">I agree to be contacted by the Suspend-cy team via WhatsApp and email about this project.</span></label><Err m={errs.agree} />
      </>}
    </div>
    {msg && <p className="err">{msg}</p>}
    <div className="row sp" style={{ marginTop: 16 }}>
      {step > 1 ? <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button> : <span />}
      {step < 4 ? <button className="btn" onClick={next}>Next</button> : <button className="btn" disabled={busy} onClick={submit}>{busy ? "Submitting…" : "Submit"}</button>}
    </div>
  </div>;
}
function fieldsOf(step: number) { return [[], ["pic_name", "brand", "email", "whatsapp", "business_type"], ["services"], ["intake_path", "city", "footage_links", "brief"], ["agree"]][step]; }
