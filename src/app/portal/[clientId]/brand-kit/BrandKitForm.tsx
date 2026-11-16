"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
export type Kit = { logo_mode: "file" | "text"; wordmark: string | null; logo_asset_id: string | null; icon_asset_id: string | null; palette: Record<string, string>; grading: { preset?: string; warmth?: number; contrast?: number; saturation?: number }; typography: { preset?: string; heading?: string; body?: string; note?: string }; voice: string | null; completeness: number };
export type Asset = { id: string; kind: string; label: string | null; url: string | null; storage_path: string | null; mime: string | null; signed_url?: string | null };
const PAL = [["primary", "Primary"], ["secondary", "Secondary"], ["accent", "Accent"], ["light", "Light"], ["dark", "Dark"]] as const;
const GRADES = [["natural", "Natural"], ["warm", "Warm"], ["cool", "Cool"], ["moody", "Moody"], ["bright", "Bright & clean"], ["film", "Film / vintage"]];
const TYPES = [["modern", "Modern & clean"], ["classic", "Classic / serif"], ["playful", "Playful"], ["bold", "Bold"], ["custom", "I have my own fonts"]];
export function BrandKitForm({ clientId, kit, assets: initial, ig }: { clientId: string; kit: Kit; assets: Asset[]; ig: { enabled: boolean; username: string | null; status: string | null; meta?: { enabled: boolean; status: string | null; page: string | null; canPublish: boolean; via: string | null; error: string | null } } }) {
  const [k, setK] = useState<Kit>({ ...kit, palette: kit.palette ?? {}, grading: { preset: "natural", warmth: 0, contrast: 0, saturation: 0, ...kit.grading }, typography: kit.typography ?? {} });
  const [assets, setAssets] = useState(initial), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [link, setLink] = useState("");
  const router = useRouter();
  const upd = (p: Partial<Kit>) => { setK((o) => ({ ...o, ...p })); setMsg(null); setErr(null); };
  async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data ? JSON.stringify(data) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Something went wrong"); return j; }
  async function upload(kind: "logo" | "icon" | "reference" | "social", file: File) {
    setErr(null); setBusy(true);
    try {
      const u = await api(`/api/clients/${clientId}/assets`, "POST", { mode: "upload-url", kind, filename: file.name, size: file.size, mime: file.type });
      const { error } = await supabaseBrowser().storage.from("assets").uploadToSignedUrl(u.path, u.token, file, { contentType: file.type });
      if (error) throw new Error("Upload failed: " + error.message);
      const a = await api(`/api/clients/${clientId}/assets`, "POST", { mode: "register", kind, storage_path: u.path, label: file.name, mime: file.type, size: file.size });
      const row: Asset = { id: a.id, kind, label: file.name, url: null, storage_path: u.path, mime: file.type, signed_url: URL.createObjectURL(file) };
      setAssets((x) => [...x, row]);
      if (kind === "logo") upd({ logo_asset_id: a.id, logo_mode: "file" }); if (kind === "icon") upd({ icon_asset_id: a.id });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function addLink() { if (!/^https:\/\//.test(link)) { setErr("Links must start with https://"); return; } try { const a = await api(`/api/clients/${clientId}/assets`, "POST", { mode: "register", kind: "reference", url: link, label: link }); setAssets((x) => [...x, { id: a.id, kind: "reference", label: link, url: link, storage_path: null, mime: null }]); setLink(""); } catch (e) { setErr((e as Error).message); } }
  async function remove(id: string) { try { await api(`/api/assets/${id}`, "DELETE"); setAssets((x) => x.filter((a) => a.id !== id)); if (k.logo_asset_id === id) upd({ logo_asset_id: null }); if (k.icon_asset_id === id) upd({ icon_asset_id: null }); } catch (e) { setErr((e as Error).message); } }
  async function save() { setBusy(true); setErr(null); try { const j = await api(`/api/clients/${clientId}/brand-kit`, "PUT", { logo_mode: k.logo_mode, wordmark: k.wordmark ?? "", logo_asset_id: k.logo_asset_id, icon_asset_id: k.icon_asset_id, palette: k.palette, grading: k.grading, typography: k.typography, voice: k.voice ?? "" }); upd({ completeness: j.completeness }); setMsg("Saved. Thank you, our team can start using it right away."); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  const File1 = ({ kind, label }: { kind: "logo" | "icon" | "reference" | "social"; label: string }) => <label className="btn ghost" style={{ display: "inline-flex", margin: 0 }}>{label}<input type="file" hidden accept={kind === "reference" ? "image/*,video/*,application/pdf" : "image/png,image/svg+xml,image/jpeg,image/webp"} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(kind, f); e.target.value = ""; }} /></label>;
  const thumb = (a?: Asset) => a ? (a.mime?.startsWith("image/") && a.signed_url ? <img src={a.signed_url} alt={a.label ?? ""} style={{ height: 64, objectFit: "contain", background: "#fff", border: "1px solid var(--line)", borderRadius: 8, padding: 4 }} /> : <a href={a.url ?? a.signed_url ?? "#"} target="_blank" rel="noreferrer" className="small">{a.label}</a>) : null;
  const g = k.grading;
  const filter = `sepia(${Math.max(0, (g.warmth ?? 0)) / 250}) hue-rotate(${Math.min(0, g.warmth ?? 0) / 4}deg) contrast(${1 + (g.contrast ?? 0) / 200}) saturate(${1 + (g.saturation ?? 0) / 100})`;
  return <div className="grid">
    <div className="card"><div className="row sp"><b>Completeness</b><span>{k.completeness}%</span></div><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${k.completeness}%` }} /></div></div>
    <section className="card"><h2>Logo</h2>
      <div className="row">{(["file", "text"] as const).map((m) => <label key={m} className="choice" data-on={k.logo_mode === m}><input type="radio" checked={k.logo_mode === m} onChange={() => upd({ logo_mode: m })} />{m === "file" ? "Upload a logo file" : "No logo yet, use text"}</label>)}</div>
      {k.logo_mode === "file" ? <div className="row" style={{ marginTop: 12 }}>{thumb(assets.find((a) => a.id === k.logo_asset_id))}<File1 kind="logo" label={k.logo_asset_id ? "Replace logo" : "Choose file (PNG/SVG)"} /></div>
        : <><label htmlFor="wm">Logo text</label><input id="wm" value={k.wordmark ?? ""} onChange={(e) => upd({ wordmark: e.target.value })} maxLength={60} />
          {k.wordmark && <div style={{ marginTop: 10, padding: 16, borderRadius: 10, background: k.palette.dark ?? "#111", color: k.palette.primary ?? "#fff", font: "700 1.6rem var(--font-h)" }}>{k.wordmark}</div>}</>}
      <h3 style={{ marginTop: 20 }}>Icon / logogram (optional)</h3><div className="row">{thumb(assets.find((a) => a.id === k.icon_asset_id))}<File1 kind="icon" label={k.icon_asset_id ? "Replace icon" : "Upload icon"} /></div>
    </section>
    <section className="card"><h2>Colour palette</h2><p className="mute small">At least a primary colour. Mockups and designs follow this palette.</p>
      <div className="grid g3">{PAL.map(([key, lab]) => <div key={key}><label htmlFor={`c-${key}`}>{lab}</label><div className="row" style={{ flexWrap: "nowrap" }}>
        <input type="color" aria-label={`Choose ${lab} colour`} value={k.palette[key] ?? "#cccccc"} onChange={(e) => upd({ palette: { ...k.palette, [key]: e.target.value.toUpperCase() } })} style={{ width: 48, padding: 2, height: 42 }} />
        <input id={`c-${key}`} value={k.palette[key] ?? ""} placeholder="#RRGGBB" onChange={(e) => upd({ palette: { ...k.palette, [key]: e.target.value } })} /></div></div>)}</div>
      <div className="row" style={{ marginTop: 12, gap: 0, borderRadius: 10, overflow: "hidden", height: 36 }}>{PAL.filter(([key]) => k.palette[key]).map(([key]) => <i key={key} style={{ flex: 1, height: 36, background: k.palette[key] }} />)}</div>
    </section>
    <section className="card"><h2>Design & video references</h2><p className="mute small">Examples of feeds, videos, or brands you like. Upload files or paste links.</p>
      <div className="grid g3">{assets.filter((a) => a.kind === "reference").map((a) => <div key={a.id} className="row sp" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 8 }}>{thumb(a)}<button className="btn ghost small" onClick={() => remove(a.id)} aria-label="Remove reference">Remove</button></div>)}</div>
      <div className="row" style={{ marginTop: 12 }}><File1 kind="reference" label="Upload reference" /><input style={{ flex: 1, minWidth: 200 }} value={link} placeholder="https://instagram.com/p/… or YouTube" onChange={(e) => { setLink(e.target.value); setErr(null); }} /><button className="btn ghost" onClick={addLink}>Add link</button></div>
    </section>
    <section className="card"><h2>Brand Instagram</h2>
      <p className="mute small">So we can understand your posting style and brand voice. Choose one option.</p>
      {ig.status === "ok" && <p className="tag ok" role="status">Instagram connected successfully.</p>}
      {ig.status && ig.status !== "ok" && <p className="err">{{ off: "Instagram connection has not been enabled by our team yet. Please upload screenshots instead.", cancelled: "Instagram permission was cancelled.", denied: "This account cannot connect this project.", error: "Instagram could not be connected. Please try again or upload screenshots.", invalid: "The link has expired, please try again." }[ig.status] ?? "Instagram is not connected."}</p>}
      <div className="grid g2">
        <div className="card"><h3>1. Connect your account (recommended)</h3><p className="small mute">Instagram Business/Creator account. We only read your profile and posts; we cannot post or read DMs. You can revoke access at any time from your Instagram settings.</p>
          {ig.username ? <p className="small">Connected: <b>@{ig.username}</b></p> : null}
          {ig.enabled ? <a className="btn" href={`/api/integrations/instagram/connect?client=${clientId}`}>{ig.username ? "Reconnect" : "Connect Instagram"}</a> : <p className="sim-note">Coming soon. Please use screenshots for now.</p>}</div>
        <div className="card"><h3>2. Or upload screenshots</h3><p className="small mute">A screenshot of your profile page (with bio visible) and 1–3 screenshots of your best feed posts/Reels.</p>
          <div className="row">{assets.filter((a) => a.kind === "social").map((a) => <span key={a.id} className="row" style={{ gap: 4 }}>{thumb(a)}<button className="btn ghost small" onClick={() => remove(a.id)} aria-label="Remove screenshot">Remove</button></span>)}</div>
          <div style={{ marginTop: 8 }}><File1 kind="social" label="Upload screenshot" /></div></div>
      </div>
      {ig.meta && <div className="card" style={{ marginTop: 12 }}><h3>Auto-publish to Instagram (optional)</h3>
        <p className="small mute">So the content you approve goes live on its own at the scheduled time. This requires an Instagram Business/Creator account linked to a Facebook Page. We can only publish content that has passed your review and our final check, we never read DMs, and you can revoke access at any time from your Facebook settings.</p>
        {ig.meta.status && <p className={ig.meta.status === "ok" ? "tag ok" : "err"} role="status">{{ ok: "Connected. Upcoming scheduled posts will be published automatically.", noperm: "Connected, but the publishing permission was not granted. Reconnect and allow all permissions.", nopage: "No Facebook Page is linked to your Instagram Business account yet. Link one first in Instagram settings → Account → Linked Pages.", cancelled: "Permission was cancelled.", off: "Auto-publish has not been enabled by our team yet. Your content will still go live, published manually by our team.", denied: "This account cannot connect this project.", error: "Could not connect yet. Please try again shortly.", expired: "Page selection timed out, please try again." }[ig.meta.status] ?? ""}</p>}
        {ig.meta.via === "facebook_page" && <p className="small">Via Page <b>{ig.meta.page}</b> · {ig.meta.canPublish ? <span className="tag ok">auto-publish active</span> : <span className="tag warn">needs reconnecting</span>}{ig.meta.error && <span className="mute"> · {ig.meta.error}</span>}</p>}
        {ig.meta.enabled ? <a className="btn" href={`/api/integrations/meta/connect?client=${clientId}`}>{ig.meta.via === "facebook_page" ? "Reconnect via Facebook" : "Connect via Facebook"}</a>
          : <p className="sim-note">Not enabled yet. Your content will still be published manually by our team on schedule.</p>}</div>}
    </section>
    <section className="card"><h2>Photo & video colour grading</h2>
      <div className="row">{GRADES.map(([v, l]) => <label key={v} className="choice" data-on={g.preset === v}><input type="radio" checked={g.preset === v} onChange={() => upd({ grading: { ...g, preset: v } })} />{l}</label>)}</div>
      <div className="grid g3" style={{ marginTop: 12 }}>{([["warmth", "Warmth"], ["contrast", "Contrast"], ["saturation", "Saturation"]] as const).map(([key, l]) => <div key={key}><label htmlFor={`g-${key}`}>{l}: {g[key] ?? 0}</label><input id={`g-${key}`} type="range" min={-100} max={100} value={g[key] ?? 0} onChange={(e) => upd({ grading: { ...g, [key]: Number(e.target.value) } })} /></div>)}</div>
      <div aria-hidden style={{ marginTop: 12, height: 120, borderRadius: 10, filter, background: "linear-gradient(135deg,#d9a273,#6b8fb3 55%,#2f3b2a)" }} /><p className="hint">Approximate preview. Final grading is always checked by our editors.</p>
    </section>
    <section className="card"><h2>Typography & brand voice</h2>
      <div className="row">{TYPES.map(([v, l]) => <label key={v} className="choice" data-on={k.typography.preset === v}><input type="radio" checked={k.typography.preset === v} onChange={() => upd({ typography: { ...k.typography, preset: v } })} />{l}</label>)}</div>
      {k.typography.preset === "custom" && <div className="grid g2"><div><label>Heading font</label><input value={k.typography.heading ?? ""} onChange={(e) => upd({ typography: { ...k.typography, heading: e.target.value } })} /></div><div><label>Body font</label><input value={k.typography.body ?? ""} onChange={(e) => upd({ typography: { ...k.typography, body: e.target.value } })} /></div></div>}
      <label htmlFor="voice">How does your brand “speak”?</label><textarea id="voice" rows={3} value={k.voice ?? ""} onChange={(e) => upd({ voice: e.target.value })} placeholder="Example: relaxed and friendly, addresses customers as “you”, not too many emojis." />
    </section>
    {err && <p className="err" role="alert">{err}</p>}{msg && <p className="tag ok" role="status">{msg}</p>}
    <div><button className="btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save brand kit"}</button></div>
  </div>;
}
