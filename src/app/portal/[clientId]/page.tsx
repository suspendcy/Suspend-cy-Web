import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PublicHeader } from "@/components/PublicHeader";
import { GateDecision, PayButton } from "@/components/ClientActions";
import { NotificationBell } from "@/components/review/NotificationBell";
import { STAGES_EN as STAGES, rupiah, tglEn as tgl, jamEn as jam } from "@/lib/format";
import { gatewayName } from "@/lib/payments/provider";
import { TestimonialForm, TestimonialConsent } from "@/components/testimonials/TestimonialForm";
type Prog = { client_id: string; name: string; stage: number; status: string; intake_path: string; tasks_total: number; tasks_done: number; waiting_you: number; brand_completeness: number | null };
export default async function ClientPortal({ params }: { params: { clientId: string } }) {
  const me = await requireRole(["klien", "owner"], `/portal/${params.clientId}`);
  const sb = supabaseServer();
  const [{ data: p }, { data: gates }, { data: invs }, { data: meets }] = await Promise.all([
    sb.from("client_progress").select("*").eq("client_id", params.clientId).maybeSingle(),
    sb.from("review_gates").select("id,target_type,gate,round,round_limit,period,created_at").eq("client_id", params.clientId).eq("status", "pending").in("gate", ["client_review", "final"]),
    sb.from("invoices").select("id,number,title,total,status,due_on").eq("client_id", params.clientId).order("issued_on", { ascending: false }),
    sb.from("meetings").select("id,title,mode,starts_at,location,meet_url").eq("client_id", params.clientId).eq("status", "scheduled").gte("ends_at", new Date().toISOString()).order("starts_at")
  ]);
  const [{ data: ts }, { data: posts }, { data: cc }] = await Promise.all([
    sb.rpc("testimonial_slot", { p_client: params.clientId }),
    sb.from("content_calendar").select("id,title,format,publish_at,status,publish_status,permalink,published_at").eq("client_id", params.clientId).in("status", ["scheduled", "published"])
      .gte("publish_at", new Date(Date.now() - 30 * 864e5).toISOString()).order("publish_at").limit(40),
    sb.from("client_contacts").select("pic_name").eq("client_id", params.clientId).limit(1).maybeSingle(),
  ]);
  const tslot = ((ts as { invoice_id: string; period: string; testimonial_id: string | null; status: string | null; consent_mode: string | null; project_done: boolean }[] | null) ?? [])[0];
  if (!p) notFound();                       // RLS: klien lain tidak akan pernah mendapat baris ini
  // File final: hanya terbuka bila ada invoice lunas dan tidak ada tagihan terbit yang belum dibayar.
  // Klien tidak punya akses baca ke folder final (RLS & storage policy), jadi tautan dibuat server setelah syarat lunas terpenuhi.
  const list = (invs ?? []) as { status: string }[];
  const paidUp = list.some((i) => i.status === "paid") && !list.some((i) => i.status === "issued");
  let finals: { id: string; label: string | null; href: string | null }[] = [];
  if (paidUp) {
    const admin = supabaseAdmin();
    const { data: fs } = await admin.from("assets").select("id,label,storage_path,url").eq("client_id", params.clientId).eq("kind", "final");
    finals = await Promise.all((fs ?? []).map(async (f: { id: string; label: string | null; storage_path: string | null; url: string | null }) =>
      ({ id: f.id, label: f.label, href: f.url ?? (f.storage_path ? (await admin.storage.from("assets").createSignedUrl(f.storage_path, 600, { download: true })).data?.signedUrl ?? null : null) })));
  }
  const g = p as Prog, pct = g.tasks_total ? Math.round((g.tasks_done / g.tasks_total) * 100) : 0;
  return <div className="light"><PublicHeader /><main className="wrap" style={{ padding: "32px 16px 64px" }}>
    <p className="mute small"><Link href="/portal">Portal</Link> / {g.name}</p>
    <div className="row sp"><h1>{g.name}</h1><NotificationBell /></div>
    <div className="grid g3" style={{ margin: "16px 0" }}>
      <div className="card"><div className="mute small">Current stage</div><h3>{STAGES[Math.min(g.stage, 15)]}</h3><div className="bar" aria-hidden><i style={{ width: `${(g.stage / 15) * 100}%` }} /></div><div className="hint">Stage {g.stage} of 15</div></div>
      <div className="card"><div className="mute small">Tasks completed</div><h3>{g.tasks_done}/{g.tasks_total}</h3><div className="bar" aria-hidden><i style={{ width: `${pct}%` }} /></div></div>
      <div className="card"><div className="mute small">Brand kit</div><h3>{g.brand_completeness ?? 0}% complete</h3><Link href={`/portal/${g.client_id}/brand-kit`} className="btn ghost" style={{ marginTop: 6 }}>{(g.brand_completeness ?? 0) < 100 ? "Complete" : "View"} brand kit</Link></div>
    </div>
    <section className="card" style={{ marginBottom: 16 }}><div className="row sp"><div><h2 style={{ margin: 0 }}>Presentation & mockups</h2><p className="mute small" style={{ margin: 0 }}>Feed plan (current vs proposed), design samples, and product mockups. Please review before making payment.</p></div>
      <Link href={`/portal/${g.client_id}/presentasi`} className="btn">View presentation</Link></div></section>
    {!!meets?.length && <section className="card" style={{ marginBottom: 16 }}><h2>Upcoming meetings</h2>
      {meets.map((m: { id: string; title: string; mode: string; starts_at: string; location: string | null; meet_url: string | null }) => <p key={m.id} style={{ margin: "6px 0" }}><b>{m.title}</b> · {jam(m.starts_at)} WIB · {m.mode === "online" ? (m.meet_url ? <a href={m.meet_url} target="_blank" rel="noreferrer">Join meeting</a> : "link to follow") : m.location}</p>)}
      <p className="hint">A calendar invitation has also been sent to your email.</p></section>}
    <section className="card" style={{ marginBottom: 16 }}><h2>Awaiting your feedback</h2>
      {!gates?.length ? <p className="mute">Nothing to review right now. We will notify you by email and WhatsApp when content is ready for your review.</p>
        : gates.map((x: { id: string; target_type: string; gate: string; round: number; round_limit: number; period: string | null; created_at: string }) => x.target_type === "feed" ? <div key={x.id} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
          <div className="row sp"><b>Feed plan {x.period} · revision {Math.min(x.round, x.round_limit)} of {x.round_limit}</b><Link className="btn" href={`/portal/${params.clientId}/review/${x.id}`}>Review & approve</Link></div></div> : <div key={x.id} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
          <div className="row sp"><b>{{ slot: "Content", spec: "Creative brief", asset: "Design file", stage: "Stage output", mockup: "Mockup" }[x.target_type]} · {x.gate === "final" ? "final approval" : "review"}</b><span className="mute small">{tgl(x.created_at)}</span></div>
          <GateDecision id={x.id} round={x.round} limit={x.round_limit} /></div>)}
    </section>
    <section className="card" style={{ marginBottom: 16 }}><h2>Project timeline</h2>
      <ol className="small" style={{ columns: 2, columnGap: 32, paddingLeft: 18, margin: 0 }}>{STAGES.map((s, i) => <li key={s} style={{ color: i < g.stage ? "var(--ok)" : i === g.stage ? "var(--ink)" : "var(--mute)", fontWeight: i === g.stage ? 700 : 400 }}>{s}{i < g.stage ? " ✓" : ""}</li>)}</ol>
    </section>
    <section className="card"><h2>Invoices</h2>
      {!invs?.length ? <p className="mute">No invoices yet.</p> : <div className="tbl"><table><thead><tr><th>Number</th><th>For</th><th>Total</th><th>Due</th><th /></tr></thead><tbody>
        {invs.map((i: { id: string; number: string; title: string; total: number; status: string; due_on: string }) => <tr key={i.id}><td>{i.number}</td><td>{i.title}</td><td>{rupiah(i.total)}</td><td>{tgl(i.due_on)}</td><td>{i.status === "paid" ? <span className="tag ok">Paid</span> : <PayButton gateway={gatewayName()} invoiceId={i.id} />}</td></tr>)}
      </tbody></table></div>}
    </section>
    {!!posts?.length && <section className="card" style={{ marginTop: 16 }}><h2>Publishing schedule</h2>
      <p className="mute small">Content you have approved that has passed our final check. Each post goes live right on schedule.</p>
      <div className="tbl"><table><thead><tr><th>Goes live</th><th>Content</th><th>Status</th></tr></thead><tbody>
        {(posts as { id: string; title: string | null; format: string; publish_at: string; status: string; publish_status: string; permalink: string | null }[]).map((x) => <tr key={x.id}><td>{jam(x.publish_at)}</td><td>{x.title ?? x.format}</td>
          <td>{x.status === "published" ? (x.permalink ? <a href={x.permalink} target="_blank" rel="noopener">Live ↗</a> : <span className="tag ok">Live</span>) : <span className="tag">Scheduled</span>}</td></tr>)}
      </tbody></table></div></section>}
    {tslot && me.role === "klien" && <section className="card" style={{ marginTop: 16 }}><h2>Testimonial</h2>
      {tslot.testimonial_id ? <><p className="small">Thank you for sharing your experience. {tslot.status === "waiting" ? "Your testimonial will appear on our website once all content for this period is live." : ""}</p>
        <TestimonialConsent id={tslot.testimonial_id} status={tslot.status ?? "pending"} consent={tslot.consent_mode ?? "named"} /></>
        : <TestimonialForm clientId={g.client_id} invoiceId={tslot.invoice_id} projectDone={tslot.project_done} defaults={{ name: (cc as { pic_name: string } | null)?.pic_name ?? "", role: `Owner, ${g.name}` }} />}
    </section>}
    <section className="card" style={{ marginTop: 16 }}><h2>Final files</h2>
      {!paidUp ? <p className="mute">🔒 Final files unlock automatically once the invoice is paid, and we will also email you the link.</p>
        : !finals.length ? <p className="mute">Your invoice is paid. Thank you. Our team is preparing the final files and will send them by email.</p>
        : <ul>{finals.map((f) => <li key={f.id}>{f.href ? <a href={f.href}>{f.label ?? "File"}</a> : f.label} <span className="mute small">(link valid for 10 minutes; reload the page for a new link)</span></li>)}</ul>}
    </section>
  </main></div>;
}
