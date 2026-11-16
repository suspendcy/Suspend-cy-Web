import Link from "next/link";
import { getMe } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { TASK_LABEL, tgl } from "@/lib/format";
import { WaOutbox } from "@/components/WaOutbox";
import { waLink } from "@/lib/wa";
export default async function Home() {
  const me = (await getMe())!, sb = supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const [{ count: leads }, { count: active }, { data: tasks }, { count: dead }, { data: wa }] = await Promise.all([
    sb.from("clients").select("id", { count: "exact", head: true }).eq("status", "lead"),
    sb.from("clients").select("id", { count: "exact", head: true }).in("status", ["onboarding", "active"]),
    sb.from("tasks").select("id,title,status,due,clients(name)").neq("status", "done").order("due", { ascending: true, nullsFirst: false }).limit(8),
    me.role === "owner" ? sb.from("jobs").select("id", { count: "exact", head: true }).eq("status", "dead") : Promise.resolve({ count: 0 }),
    sb.from("wa_outbox").select("id,to_number,body,purpose,clients(name)").eq("status", "ready").order("created_at").limit(20)
  ]);
  const waList = ((wa ?? []) as { id: string; to_number: string; body: string; purpose: string; clients: { name: string } | { name: string }[] | null }[])
    .map((m) => ({ id: m.id, to_number: m.to_number, body: m.body, purpose: m.purpose, link: waLink(m.to_number, m.body), client: (Array.isArray(m.clients) ? m.clients[0] : m.clients)?.name ?? "Klien" }));
  return <>
    <h1>Selamat datang, {me.name.split(" ")[0]}</h1><p className="mute">Ringkasan hari ini.</p>
    <div className="grid g3" style={{ margin: "16px 0" }}>
      <div className="card"><div className="mute small">Calon klien baru</div><h2>{leads ?? 0}</h2></div>
      <div className="card"><div className="mute small">Proyek berjalan</div><h2>{active ?? 0}</h2></div>
      {me.role === "owner" && <Link href="/dashboard/pengaturan/otomasi" className="card" style={{ textDecoration: "none" }}><div className="mute small">Job otomasi gagal</div><h2 style={{ color: dead ? "#F2A39A" : undefined }}>{dead ?? 0}</h2></Link>}
    </div>
    <section className="card" style={{ marginBottom: 16 }}><div className="row sp"><h2>WhatsApp siap kirim</h2><span className="tag">{waList.length}</span></div><WaOutbox initial={waList} /></section>
    <section className="card"><div className="row sp"><h2>Tugas terdekat</h2><Link href="/dashboard/tugas" className="small">Semua tugas →</Link></div>
      {!tasks?.length ? <p className="mute">Tidak ada tugas terbuka. Waktunya menyiapkan ide konten berikutnya.</p> : <div className="tbl"><table><tbody>
        {tasks.map((t: { id: string; title: string; status: string; due: string | null; clients: { name: string } | { name: string }[] | null }) => { const c = Array.isArray(t.clients) ? t.clients[0] : t.clients; return <tr key={t.id}><td>{t.title}<div className="mute small">{c?.name ?? "Internal"}</div></td><td><span className="tag">{TASK_LABEL[t.status]}</span></td><td style={{ color: t.due && t.due < today ? "#F2A39A" : undefined }}>{tgl(t.due)}</td></tr>; })}
      </tbody></table></div>}
    </section>
  </>;
}
