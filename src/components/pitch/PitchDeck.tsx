"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Deck } from "@/lib/pitch/deck";
import { FeedCompare, PlanGrid } from "./FeedCompare";
import { Mockup3D, MockThumb } from "./MockupViewer";
import { mockObj } from "@/lib/mockup/objects";
const FMT: Record<string, string> = { feed: "Single image", carousel: "Carousel", reels: "Reels", story: "Story", ads: "Ads" };
/** latar terang → teks gelap (luminans sederhana, cukup untuk label) */
const light = (h: string) => { const x = h.replace("#", ""), v = [0, 2, 4].map((k) => parseInt(x.slice(k, k + 2), 16)); return 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] > 150; };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Presentasi pitching. mode "present" = layar penuh untuk meeting (online: bagikan layar, offline: proyektor/TV); "client" = tautan klien. */
export function PitchDeck({ deck, mode, portalUrl }: { deck: Deck; mode: "present" | "client"; portalUrl?: string }) {
  const brand = { ...deck.brand, name: deck.client.name };
  const [mk, setMk] = useState(deck.mockups[0]?.id ?? null);
  const slides: { key: string; title: string; el: JSX.Element }[] = [];
  const p = deck.brand.palette;
  slides.push({ key: "cover", title: "Cover", el: <div className="pd-cover" style={{ background: p.primary ?? "#0D1B3D" }}>
    <div className="pd-cover-in" style={{ color: p.light ?? "#fff" }}>
      {deck.brand.logo_url ? <img src={deck.brand.logo_url} alt={`${deck.client.name} logo`} className="pd-logo" /> : <b className="pd-word">{deck.brand.wordmark ?? deck.client.name}</b>}
      <h1>Content plan for {deck.client.name}</h1>
      <p>Prepared by Suspend-cy{deck.meeting ? ` for our meeting on ${new Date(deck.meeting.starts_at).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB` : ""}.</p>
    </div></div> });
  slides.push({ key: "brand", title: "What we learned about your brand", el: <div className="pd-pad"><h2>What we learned about {deck.client.name}</h2>
    <div className="pd-cols">
      <div><h3>Tone of voice</h3><p className="pd-big">{deck.brand.tone || "We will confirm this together in this meeting."}</p>{deck.brand.address && <p>How you address customers: <b>“{deck.brand.address}”</b></p>}
        <h3>Audience</h3><p>{deck.brand.audience || "–"}</p>{!!deck.brand.pains.length && <ul>{deck.brand.pains.slice(0, 3).map((x) => <li key={x}>{x}</li>)}</ul>}</div>
      <div><h3>Identity we protect</h3><div className="pd-pal">{Object.entries(p).map(([k, v]) => <span key={k} style={{ background: v }} title={`${k} ${v}`}><i>{v}</i></span>)}</div>
        <p className="pd-small">Fonts: {deck.brand.fonts.join(" · ") || "not chosen yet"} · photo grading: {deck.brand.grading || "–"}</p>
        {!!deck.brand.mood.length && <p className="pd-small">Mood: {deck.brand.mood.join(", ")}</p>}
        <p className="pd-note">Your logo, colours, and brand rules always come first. We add our approach to layout, rhythm, and finishing.</p></div>
    </div></div> });
  if (deck.strategy) { const s = deck.strategy; slides.push({ key: "strategi", title: "Strategy", el: <div className="pd-pad"><h2>Strategy for {new Date(s.period + "-01").toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2>
    <div className="pd-bar">{s.pillars.map((x, i) => { const bg = [p.primary, p.accent, p.secondary, p.dark, p.light][i % 5] ?? "#777777"; return <span key={x.name} style={{ flex: x.share, background: bg, color: light(bg) ? "#1A1A1A" : "#fff", textShadow: "none" }}><b>{x.name}</b><i>{x.share}%</i></span>; })}</div>
    <div className="pd-cols"><div><h3>Weekly themes</h3><ol>{s.weeks.map((w) => <li key={w.week}><b>Week {w.week}</b> — {w.theme}{w.moment ? <em> · {w.moment}</em> : null}</li>)}</ol></div>
      <div><h3>Posting rhythm</h3><ul>{s.frequency.map((f) => <li key={f.format}>{FMT[f.format] ?? f.format}: {f.per_month}× per month</li>)}</ul><p className="pd-small">Days: {s.posting.days.join(", ")} · times: {s.posting.times.join(" / ")} WIB. {s.posting.note}</p></div></div></div> }); }
  slides.push({ key: "feed", title: "Current vs plan", el: <div className="pd-pad"><h2>Current feed vs proposed plan</h2><FeedCompare deck={deck} />
    {deck.plan.some((t) => t.status !== "approved") && <p className="pd-small">A “draft” label marks designs for discussion. Final posts use your original photos.</p>}</div> });
  if (deck.plan.length) slides.push({ key: "desain", title: "Design samples", el: <div className="pd-pad"><h2>A closer look</h2><div className="pd-zoom"><PlanGrid tiles={deck.plan.slice(0, 3)} /></div></div> });
  if (deck.mockups.length) { const cur = deck.mockups.find((m) => m.id === mk) ?? deck.mockups[0]; slides.push({ key: "mockup", title: "Mockup 3D", el: <div className="pd-pad"><h2>{mockObj(cur.obj).name} mockup</h2>
    <div className="pd-cols"><div><Mockup3D brand={brand} item={cur} /></div><div className="pd-mklist">{deck.mockups.map((m) => <button key={m.id} type="button" aria-pressed={m.id === cur.id} onClick={() => setMk(m.id)}><MockThumb brand={brand} item={m} /><span>{mockObj(m.obj).name}</span></button>)}</div></div></div> }); }
  slides.push({ key: "paket", title: "Packages & next steps", el: <div className="pd-pad"><h2>Packages & next steps</h2>
    <div className="pd-cols"><div><h3>Packages discussed</h3><ul className="pd-pkg">{deck.packages.map((x) => <li key={x.name}><b>{x.name}</b>{x.qty > 1 ? ` × ${x.qty}` : ""}{x.price ? <span>{rp(x.price)}{x.unit ?? ""}</span> : <span>{x.billing}</span>}</li>)}</ul></div>
      <div><h3>After this meeting</h3><ol><li>We note your feedback and refine the designs.</li><li>The invoice is issued and payment is made via QRIS/transfer in the portal.</li><li>Production starts on the calendar, and you approve every piece of content before it goes live.</li></ol>
        {portalUrl && <a className="pd-cta" href={portalUrl}>Open client portal</a>}</div></div></div> });

  const [i, setI] = useState(0), root = useRef<HTMLDivElement>(null);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("canvas,input,textarea")) return; if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(1); } if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(-1); } if (e.key === "f" && mode === "present") root.current?.requestFullscreen?.(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [go, mode]);
  const s = slides[i];
  return <div ref={root} className={`pd ${mode}`}>
    <div className="pd-stage" aria-live="polite" aria-label={`Slide ${i + 1} of ${slides.length}: ${s.title}`}>{s.el}</div>
    <nav className="pd-nav" aria-label="Presentation navigation">
      <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">←</button>
      <span className="pd-dots">{slides.map((x, k) => <button key={x.key} type="button" aria-label={`${k + 1}. ${x.title}`} aria-current={k === i} onClick={() => setI(k)} />)}</span>
      <span className="pd-count">{i + 1}/{slides.length} · {s.title}</span>
      <button type="button" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Next slide">→</button>
      {mode === "present" && <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.())}>Full screen</button>}
    </nav>
  </div>;
}
