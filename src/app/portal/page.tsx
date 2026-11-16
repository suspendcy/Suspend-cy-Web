import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { PublicHeader } from "@/components/PublicHeader";
import { STAGES_EN as STAGES } from "@/lib/format";
export default async function Portal() {
  const me = await requireRole(["klien", "owner"], "/portal");
  const { data } = await supabaseServer().from("client_progress").select("client_id,name,stage,status");
  const rows = (data ?? []) as { client_id: string; name: string; stage: number; status: string }[];
  if (me.role === "klien" && rows.length === 1) redirect(`/portal/${rows[0].client_id}`);
  return <div className="light"><PublicHeader /><main className="wrap" style={{ padding: "32px 16px" }}>
    <h1>Hi, {me.name.split(" ")[0]}</h1>
    {!rows.length ? <div className="card"><p>No project is linked to {me.email} yet.</p><p className="mute small">Make sure you sign in with the same email you registered with, or <Link href="/daftar">start a new project</Link>.</p></div>
      : <div className="grid g2">{rows.map((r) => <Link key={r.client_id} href={`/portal/${r.client_id}`} className="card" style={{ textDecoration: "none" }}><h3>{r.name}</h3><p className="mute small">Stage: {STAGES[Math.min(r.stage, 15)]}</p></Link>)}</div>}
    <form action="/api/auth/signout" method="post" style={{ marginTop: 24 }}><button className="btn ghost">Sign out</button></form>
  </main></div>;
}
