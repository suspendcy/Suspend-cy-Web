import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { runBatch } from "@/lib/orchestrator/runner";
import { sendMail } from "@/lib/email";
import { RetryJob } from "@/components/OwnerActions";
import { jam } from "@/lib/format";
type J = { id: string; type: string; status: string; attempts: number; max_attempts: number; run_after: string; last_error: string | null; created_at: string };
const TONE: Record<string, string> = { done: "ok", failed: "warn", dead: "bad", running: "", queued: "" };
export default async function Otomasi({ searchParams }: { searchParams: { status?: string } }) {
  await requireRole(["owner"], "/dashboard/pengaturan/otomasi");
  const sb = supabaseServer();
  let q = sb.from("jobs").select("id,type,status,attempts,max_attempts,run_after,last_error,created_at").order("created_at", { ascending: false }).limit(100);
  if (searchParams.status) q = q.eq("status", searchParams.status);
  const [{ data: jobs }, { data: routes }] = await Promise.all([q, sb.from("job_routes").select("event_type,job_type,delay_s,enabled").order("event_type")]);
  async function runNow() {
    "use server";
    await requireRole(["owner"]);
    await runBatch(supabaseAdmin(), { worker: "manual-owner", limit: 20, mail: sendMail, site: process.env.NEXT_PUBLIC_SITE_URL ?? "" });
    revalidatePath("/dashboard/pengaturan/otomasi");
  }
  return <><div className="row sp"><h1>Otomasi & job</h1><form action={runNow}><button className="btn">Jalankan antrean sekarang</button></form></div>
    <p className="mute">Setiap kejadian (klien daftar, tahap selesai, invoice lunas) memicu job berikutnya. Job gagal dicoba ulang otomatis (30 dtk, 2 mnt, 8 mnt, …) sampai {5} kali, lalu berstatus <b>dead</b> dan menunggu Anda.</p>
    <div className="row small" style={{ margin: "12px 0" }}>{["", "queued", "running", "failed", "dead", "done"].map((s) => <a key={s} href={s ? `?status=${s}` : "?"} className="tag">{s || "semua"}</a>)}</div>
    <div className="card tbl"><table><thead><tr><th>Job</th><th>Status</th><th>Percobaan</th><th>Jadwal</th><th /></tr></thead><tbody>
      {(jobs ?? []).map((j: J) => <tr key={j.id}><td><code>{j.type}</code><div className="mute small">{jam(j.created_at)}</div>{j.last_error && <div className="small" style={{ color: "#F2A39A" }}>{j.last_error.slice(0, 160)}</div>}</td>
        <td><span className={`tag ${TONE[j.status] ?? ""}`}>{j.status}</span></td><td className="small">{j.attempts}/{j.max_attempts}</td><td className="small">{jam(j.run_after)}</td><td>{["failed", "dead", "cancelled"].includes(j.status) && <RetryJob id={j.id} />}</td></tr>)}
    </tbody></table>{!jobs?.length && <p className="mute">Belum ada job. Coba daftar sebagai klien dari halaman publik.</p>}</div>
    <h2 style={{ marginTop: 24 }}>Aturan pemicu</h2>
    <div className="card tbl"><table><thead><tr><th>Kejadian</th><th>Job</th><th>Jeda</th></tr></thead><tbody>
      {(routes ?? []).map((r: { event_type: string; job_type: string; delay_s: number; enabled: boolean }) => <tr key={r.event_type + r.job_type}><td><code>{r.event_type}</code></td><td><code>{r.job_type}</code>{!r.enabled && <span className="tag"> nonaktif</span>}</td><td className="small">{r.delay_s ? `${r.delay_s} dtk` : "langsung"}</td></tr>)}
    </tbody></table></div></>;
}
