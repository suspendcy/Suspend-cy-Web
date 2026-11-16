"use client";
import { useEffect, useRef, useState } from "react";
type N = { id: number; kind: string; title: string; body: string | null; link: string | null; created_at: string; read: boolean };
const ago = (d: string) => { const m = Math.round((Date.now() - new Date(d).getTime()) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
/** Lonceng notifikasi (tim & klien). Memperbarui tiap 60 dtk; menandai dibaca saat dibuka. */
export function NotificationBell() {
  const [d, setD] = useState<{ items: N[]; unread: number } | null>(null), [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null);
  const load = () => fetch("/api/notifications").then((r) => (r.ok ? r.json() : null)).then((j) => j && setD(j)).catch(() => null);
  useEffect(() => { load(); const t = setInterval(load, 60000); const c = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener("click", c); return () => { clearInterval(t); document.removeEventListener("click", c); }; }, []);
  const toggle = async () => { const o = !open; setOpen(o); if (o && d?.unread) { await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: d.items.filter((n) => !n.read).map((n) => n.id) }) }); setD({ ...d, unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }); } };
  return <div className="nb" ref={ref}>
    <button type="button" className="nb-btn" aria-label={`Notifications${d?.unread ? `, ${d.unread} unread` : ""}`} aria-expanded={open} onClick={toggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 3.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {!!d?.unread && <b className="nb-dot">{d.unread > 9 ? "9+" : d.unread}</b>}</button>
    {open && <div className="nb-pop" role="dialog" aria-label="Notifications">
      <div className="nb-h"><b>Notifications</b></div>
      {!d?.items.length ? <p className="nb-empty">No new updates.</p> : <ul>{d.items.map((n) => <li key={n.id}><a href={n.link ?? "#"} onClick={() => setOpen(false)}><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small>{ago(n.created_at)}</small></a></li>)}</ul>}
    </div>}
  </div>;
}
