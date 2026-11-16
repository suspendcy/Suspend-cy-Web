"use client";
import type { Deck, PlanTile } from "@/lib/pitch/deck";
const ICON: Record<string, string> = { carousel: "▣", reels: "▶", ads: "Ad" };
/** Grid profil Instagram 3 kolom. Tile desain dirender inline (SVG milik agen, teks sudah di-escape). */
export function PlanGrid({ tiles, onOpen, empty }: { tiles: PlanTile[]; onOpen?: (t: PlanTile) => void; empty?: string }) {
  if (!tiles.length) return <p className="fc-empty">{empty ?? "No designs yet."}</p>;
  return <div className="fc-grid">{tiles.map((t) => {
    const inner = <><span className="fc-svg" dangerouslySetInnerHTML={{ __html: t.svg }} />{ICON[t.format] && <i className="fc-ic" aria-hidden="true">{ICON[t.format]}</i>}
      {t.status !== "approved" && <b className="fc-draft">draf</b>}</>;
    const label = `${t.format} · ${t.pillar ?? ""}${t.date ? " · " + new Date(t.date).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }) : ""}`;
    return onOpen ? <button key={t.slot_id} className={`fc-tile ${t.format}`} onClick={() => onOpen(t)} aria-label={`Buka desain ${label}`} title={label}>{inner}</button>
      : <div key={t.slot_id} className={`fc-tile ${t.format}`} title={label}>{inner}</div>;
  })}</div>;
}
export function NowGrid({ now }: { now: Deck["now"] }) {
  if (!now.tiles.length) return <p className="fc-empty">We could not read your current feed yet. Connect Instagram or upload a profile screenshot in the client portal.</p>;
  return <div className={now.source === "screenshot" ? "fc-shots" : "fc-grid"}>{now.tiles.map((u, i) => <div key={i} className="fc-tile"><img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" /></div>)}</div>;
}
/** "Sekarang vs rencana" — dua profil berdampingan dengan kepala profil yang sama. */
export function FeedCompare({ deck, onOpen }: { deck: Deck; onOpen?: (t: PlanTile) => void }) {
  const handle = deck.client.handle ? "@" + deck.client.handle.replace(/^@/, "") : deck.client.name;
  const head = (tag: string) => <div className="fc-head"><span className="fc-av" style={{ background: deck.brand.palette.primary ?? "#ccc" }}>{deck.brand.logo_url ? <img src={deck.brand.logo_url} alt="" /> : (deck.brand.wordmark ?? deck.client.name).slice(0, 2)}</span><div><b>{handle}</b><small>{tag}</small></div></div>;
  return <div className="fc">
    <section className="fc-phone" aria-label="Current feed">{head(deck.now.source === "instagram" ? `Current · from Instagram${deck.now.followers ? ` · ${deck.now.followers.toLocaleString("en-US")} followers` : ""}` : deck.now.source === "screenshot" ? "Current · screenshot" : "Current")}<NowGrid now={deck.now} /></section>
    <section className="fc-phone plan" aria-label="Planned feed">{head(`Plan · ${deck.plan.length} designs`)}<PlanGrid tiles={deck.plan} onOpen={onOpen} empty="Designs will appear once the copy is written." /></section>
  </div>;
}
