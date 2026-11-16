import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { STATUS_LABEL, STAGES, tgl } from "@/lib/format";
import { getMe } from "@/lib/auth";
import { TestimonialAdmin } from "@/components/testimonials/TestimonialAdmin";
type C = { id: string; name: string; business_type: string | null; status: string; stage: number; intake_path: string | null; internal_no_fee: boolean; created_at: string };
export default async function Klien({ searchParams }: { searchParams: { status?: string } }) {
  let q = supabaseServer().from("clients").select("id,name,business_type,status,stage,intake_path,internal_no_fee,created_at").order("created_at", { ascending: false });
  if (searchParams.status) q = q.eq("status", searchParams.status);
  const [{ data }, me] = await Promise.all([q, getMe()]);
  return <><h1>Klien</h1>
    <div className="row small" style={{ marginBottom: 12 }}><Link href="/dashboard/klien" className="tag">Semua</Link>{Object.entries(STATUS_LABEL).map(([k, l]) => <Link key={k} href={`?status=${k}`} className="tag" aria-current={searchParams.status === k ? "true" : undefined}>{l}</Link>)}</div>
    <div className="card tbl"><table><thead><tr><th>Brand</th><th>Status</th><th>Tahap</th><th>Masuk</th><th>Daftar</th></tr></thead><tbody>
      {(data ?? []).map((c: C) => <tr key={c.id}><td><Link href={`/dashboard/klien/${c.id}`}><b>{c.name}</b></Link>{c.internal_no_fee && <> <span className="tag">Internal · tanpa fee</span></>}<div className="mute small">{c.business_type}</div></td>
        <td><span className="tag">{STATUS_LABEL[c.status]}</span></td><td className="small">{STAGES[Math.min(c.stage, 15)]}</td><td className="small">{{ online: "Pitching online", offline: "Pitching offline", footage: "Kirim footage" }[c.intake_path ?? ""] ?? "–"}</td><td className="small">{tgl(c.created_at)}</td></tr>)}
    </tbody></table>{!data?.length && <p className="mute">Belum ada klien di sini. Pendaftaran dari halaman publik akan muncul otomatis.</p>}</div>
    {me?.role === "owner" && <TestimonialAdmin />}
  </>;
}
