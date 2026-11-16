"use client";
import { useState } from "react";
type Msg = { id: string; to_number: string; body: string; purpose: string; link: string; client: string };
const P: Record<string, string> = { welcome: "Sapaan klien baru", receipt: "Terima kasih pembayaran", meeting: "Konfirmasi jadwal" };
/** Antrean WhatsApp gratis: buka WhatsApp dengan teks siap kirim, lalu tandai terkirim. */
export function WaOutbox({ initial }: { initial: Msg[] }) {
  const [list, setList] = useState(initial), [err, setErr] = useState<string | null>(null);
  async function mark(id: string, status: "sent" | "skipped") { const r = await fetch(`/api/wa-outbox/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) }); if (r.ok) setList((l) => l.filter((m) => m.id !== id)); else setErr((await r.json()).error); }
  if (!list.length) return <p className="mute">Tidak ada pesan yang menunggu. 👍</p>;
  return <div>{list.map((m) => <div key={m.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
    <div className="row sp"><b className="small">{m.client} · {P[m.purpose] ?? m.purpose}</b><span className="mute small">+{m.to_number}</span></div>
    <p className="small mute" style={{ margin: "4px 0 8px" }}>{m.body.length > 160 ? m.body.slice(0, 160) + "…" : m.body}</p>
    <div className="row"><a className="btn" style={{ padding: "6px 12px" }} href={m.link} target="_blank" rel="noreferrer" onClick={() => mark(m.id, "sent")}>Buka WhatsApp & kirim</a><button className="btn ghost" style={{ padding: "6px 12px" }} onClick={() => mark(m.id, "skipped")}>Lewati</button></div>
  </div>)}{err && <p className="err">{err}</p>}</div>;
}
