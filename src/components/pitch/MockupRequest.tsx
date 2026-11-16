"use client";
import { useState } from "react";
import { OBJS } from "./MockupViewer";
const COLORS = [["primary", "Primary colour"], ["secondary", "Secondary colour"], ["accent", "Accent"], ["light", "Light"], ["dark", "Dark"]];
/** Klien meminta mockup 3D packaging/merchandise (kaos, kemeja, kotak, totebag, tumbler, lanyard, mug, paper bag, topi). */
export function MockupRequest({ clientId }: { clientId: string }) {
  const [r, setR] = useState({ obj: "kaos", color: "primary", note: "" }), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  async function send() { setBusy(true); setErr(null); setMsg(null); const res = await fetch(`/api/clients/${clientId}/mockups`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r) }); const j = await res.json().catch(() => ({}));
    if (res.ok) { setMsg("Request sent. Our team is preparing the mockup and will let you know when it is ready to view."); setR({ ...r, note: "" }); } else setErr(j.error ?? "Not sent yet, please try again."); setBusy(false); }
  return <section className="card"><h2>Request a packaging & merchandise mockup</h2><p className="mute small">See how your logo and colours look on a product before it goes to print.</p>
    <div className="grid g2"><div><label htmlFor="mr-obj">Product</label><select id="mr-obj" value={r.obj} onChange={(e) => setR({ ...r, obj: e.target.value })}>{OBJS.map((o) => <option key={o.key} value={o.key}>{o.name} · print area {o.print.toLowerCase()}</option>)}</select></div>
      <div><label htmlFor="mr-col">Base colour</label><select id="mr-col" value={r.color} onChange={(e) => setR({ ...r, color: e.target.value })}>{COLORS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></div>
    <label htmlFor="mr-note">Notes (optional)</label><textarea id="mr-note" rows={2} value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} placeholder="Example: black combed-cotton T-shirt, small logo on the left chest." />
    <button className="btn" style={{ marginTop: 10 }} disabled={busy} onClick={send}>{busy ? "Sending…" : "Send request"}</button>
    {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}</section>;
}
