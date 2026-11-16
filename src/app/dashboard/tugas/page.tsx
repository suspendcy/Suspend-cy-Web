import Link from "next/link";
import { getMe } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { TaskStatus } from "@/components/TaskStatus";
import { TASK_LABEL, tgl } from "@/lib/format";
type T = { id: string; title: string; status: string; due: string | null; client_id: string | null; clients: { name: string } | { name: string }[] | null };
export default async function Tugas({ searchParams }: { searchParams: { status?: string } }) {
  const me = (await getMe())!;
  let q = supabaseServer().from("tasks").select("id,title,status,due,client_id,clients(name)").order("due", { ascending: true, nullsFirst: false }).limit(300);
  q = searchParams.status ? q.eq("status", searchParams.status) : q.neq("status", "done");
  const { data } = await q;
  return <><h1>Tugas</h1><p className="mute">{me.role === "owner" ? "Semua tugas tim." : "Tugas yang ditugaskan ke Anda."}</p>
    <div className="row small" style={{ marginBottom: 12 }}><Link href="/dashboard/tugas" className="tag">Terbuka</Link>{Object.entries(TASK_LABEL).map(([k, l]) => <Link key={k} href={`?status=${k}`} className="tag">{l}</Link>)}</div>
    <div className="card tbl"><table><thead><tr><th>Tugas</th><th>Klien</th><th>Tenggat</th><th>Status</th></tr></thead><tbody>
      {(data ?? []).map((t: T) => { const c = Array.isArray(t.clients) ? t.clients[0] : t.clients; return <tr key={t.id}><td>{t.title}</td><td className="small">{t.client_id ? <Link href={`/dashboard/klien/${t.client_id}`}>{c?.name}</Link> : "Internal"}</td><td className="small">{tgl(t.due)}</td><td><TaskStatus id={t.id} status={t.status} role={me.role} /></td></tr>; })}
    </tbody></table>{!data?.length && <p className="mute">Tidak ada tugas di filter ini.</p>}</div></>;
}
