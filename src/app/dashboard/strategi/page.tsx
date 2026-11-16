import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { defaultPeriod } from "@/lib/agents/content";
import { aiEnabled } from "@/lib/agents/llm";
import { StrategyPanel } from "@/components/content/StrategyPanel";
import { WritingSamples } from "@/components/content/WritingSamples";
/** Strategi tetap owner-only (aturan dasar: tim tanpa Keuangan/Strategi). Tim melihat pilar & tema mingguan di Kalender. */
export default async function Strategi({ searchParams }: { searchParams: { client?: string; period?: string } }) {
  await requireRole(["owner"], "/dashboard/strategi");
  const sb = supabaseServer();
  const { data: clients } = await sb.from("clients").select("id,name,status").in("status", ["active", "onboarding", "paused"]).order("name");
  const list = (clients ?? []) as { id: string; name: string; status: string }[];
  const cid = searchParams.client && list.some((c) => c.id === searchParams.client) ? searchParams.client : list[0]?.id;
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.period ?? "") ? searchParams.period! : defaultPeriod();
  const { count } = cid ? await sb.from("creative_specs").select("id", { count: "exact", head: true }).eq("client_id", cid).eq("kind", "client").eq("is_active", true) : { count: 0 };
  const [y, m] = period.split("-").map(Number), shift = (d: number) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };
  return <>
    <div className="row sp"><h1>Strategi</h1><span className={`tag ${aiEnabled() ? "ok" : "sim"}`}>{aiEnabled() ? "Agent Strategi: aturan + AI (tema)" : "Agent Strategi: mesin aturan · AI nonaktif"}</span></div>
    <p className="mute">Pilar, frekuensi, dan tema mingguan disusun dari Creative Spec + kuota paket. Setelah disetujui, slot masuk Kalender dan Copywriter menulis draf per slot.</p>
    {!list.length ? <div className="card"><p className="mute">Belum ada klien aktif. Strategi muncul setelah klien membayar dan Creative Spec terbentuk.</p></div> : <>
      <form className="row" style={{ margin: "12px 0" }}>
        <select name="client" defaultValue={cid} aria-label="Klien" style={{ width: "auto" }}>{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input type="month" name="period" defaultValue={period} aria-label="Bulan" style={{ width: "auto" }} />
        <button className="btn ghost">Tampilkan</button>
        <Link className="small" href={`?client=${cid}&period=${shift(-1)}`}>← bulan lalu</Link><Link className="small" href={`?client=${cid}&period=${shift(1)}`}>bulan depan →</Link>
        <Link className="small" href={`/dashboard/kalender?client=${cid}&month=${period}`}>Buka Kalender</Link>
      </form>
      <div className="grid split-21">
        <StrategyPanel clientId={cid!} period={period} hasSpec={(count ?? 0) > 0} />
        <WritingSamples clientId={cid!} isOwner />
      </div>
    </>}
  </>;
}
