import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { PublicHeader } from "@/components/PublicHeader";
import { rupiah } from "@/lib/format";
import { AGENCY_EMAIL, waHref, mailHref, waDisplay } from "@/lib/contact";
export const revalidate = 300;
type Svc = { id: string; kind: string; name: string; category: string; description: string; includes: string[] | null; price: number | null; unit: string };
const FAQ: [string, string][] = [
  ["How many revisions are included?", "Every item includes 2 rounds of minor revisions, such as changes to copy, colour, video cuts, or slide order. Anything beyond that is discussed with you before we proceed."],
  ["What happens if a payment is late?", "We send courteous reminders 3 days before the due date, on the due date, and 3 days after. If payment has not been received 5 days after the due date, our team will contact your PIC and production will be put on hold. During that period no deliverables are sent, and the down payment is non-refundable."],
  ["Do the prices include ad spend or printing costs?", "No. Ad spend is paid directly to the platform, and printing costs are paid to the print vendor. We include an estimate in the proposal."],
  ["How quickly does the team reply?", "Our typical response time is 30–60 minutes during business hours. Throughout the project you get a dedicated coordination group and a single PIC from our team."],
];
type Testi = { id: string; display_name: string; display_role: string | null; quote: string; rating: number | null };
export default async function Home() {
  const sb = supabaseServer();
  const [{ data: svcs }, { data: testis }] = await Promise.all([
    sb.from("services").select("id,kind,name,category,description,includes,price,unit").eq("visible", true).order("sort"),
    sb.from("testimonials_public").select("id,display_name,display_role,quote,rating").order("shown_at", { ascending: false }).limit(6)
  ]);
  const paket = (svcs ?? []).filter((s: Svc) => s.kind === "paket"), satuan = (svcs ?? []).filter((s: Svc) => s.kind === "satuan");
  const Card = ({ s }: { s: Svc }) => <div className="card"><span className="tag">{s.category}</span><h3 style={{ marginTop: 10 }}>{s.name}</h3><p className="mute small">{s.description}</p>{!!s.includes?.length && <ul className="small" style={{ paddingLeft: 18 }}>{s.includes.map((x) => <li key={x}>{x}</li>)}</ul>}
    <p className="small">{s.price != null ? <><span className="mute">Starting from </span><b>{rupiah(s.price)}</b> <span className="mute">{s.unit}</span></> : <b>Contact us for a quote</b>}</p>
    <a className="small" href={waHref(`Hi Suspend-cy, I am interested in ${s.name}. Could I get a full quote?`)} target="_blank" rel="noopener">Request a quote →</a></div>;
  return <div className="light">
    <PublicHeader />
    <section className="wrap" style={{ padding: "64px 16px 40px" }}>
      <p className="mute small" style={{ letterSpacing: ".14em", fontWeight: 600 }}>AI-POWERED CREATIVE AGENCY</p>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3.4rem)", maxWidth: 760 }}>MORE THAN JUST POSTING, EVERY PIECE OF CONTENT HAS A PURPOSE</h1>
      <p className="mute" style={{ maxWidth: 640 }}>Suspend-cy delivers social media management, brand development, and performance ads through an AI-assisted workflow. Every deliverable is reviewed and approved by our team before it reaches you.</p>
      <div className="row" style={{ marginTop: 20 }}><Link href="/daftar" className="btn">Start a Project</Link><a href={waHref("Hi Suspend-cy, I would like to consult about my brand.")} className="btn ghost" target="_blank" rel="noopener">Consult via WhatsApp</a></div>
    </section>
    <section className="wrap" style={{ paddingBottom: 32 }}><div className="card" style={{ background: "#0D1B3D", color: "#F7F8FB" }}>
      <h2 style={{ marginTop: 0, color: "#F7F8FB" }}>How it works</h2>
      <div className="row" style={{ gap: 8 }}>{["Brief", "AI Production", "Approval", "Scheduling"].map((x, i) => <span key={x} className="tag" style={{ background: "#F7F8FB", color: "#0D1B3D" }}>{i + 1}. {x}</span>)}</div></div></section>
    <section id="layanan" className="wrap" style={{ paddingBottom: 40 }}>
      <h2>Integrated packages</h2><p className="mute small">Listed prices are starting prices. The final fee depends on scope and is always stated in the proposal before work begins.</p><div className="grid g3">{paket.map((s: Svc) => <Card key={s.id} s={s} />)}</div>
      <h2 style={{ marginTop: 32 }}>Individual services</h2>
      <p className="mute small">For specific needs without committing to a full package. They can also be added to an ongoing package.</p>
      <div className="grid g3">{satuan.map((s: Svc) => <Card key={s.id} s={s} />)}</div>
    </section>
    {!!testis?.length && <section className="wrap" style={{ paddingBottom: 56 }}>
      <h2>What our clients say</h2><p className="mute small">Written by our clients and shown with their permission, unedited.</p>
      <div className="grid g2">{testis.map((t: Testi) => <figure key={t.id} className="card" style={{ margin: 0 }}>
        {t.rating && <div aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}<span className="mute">{"★".repeat(5 - t.rating)}</span></div>}
        <blockquote style={{ margin: "8px 0" }}>“{t.quote}”</blockquote>
        <figcaption className="mute small">{t.display_name}{t.display_role ? ", " + t.display_role : ""}</figcaption></figure>)}</div>
      <p style={{ marginTop: 12 }}><Link href="/testimoni">See all testimonials →</Link></p>
    </section>}
    <section id="faq" className="wrap" style={{ paddingBottom: 40 }}><h2>Frequently asked questions</h2>
      {FAQ.map(([q, a]) => <details key={q} className="card" style={{ marginBottom: 8 }}><summary style={{ cursor: "pointer", fontWeight: 600 }}>{q}</summary><p className="mute" style={{ marginBottom: 0 }}>{a}</p></details>)}</section>
    <section className="wrap" style={{ paddingBottom: 48 }}><div className="card"><h2 style={{ marginTop: 0 }}>Ready to take your brand to the next level?</h2>
      <p className="mute">Start with a free, no-obligation consultation. Typical response time is 30–60 minutes during business hours.</p>
      <div className="row"><Link href="/daftar" className="btn">Start a Project</Link><a className="btn ghost" href={waHref("Hi Suspend-cy, I would like to consult about my brand.")} target="_blank" rel="noopener">WhatsApp {waDisplay()}</a><a className="btn ghost" href={mailHref("Brand consultation")}>{AGENCY_EMAIL}</a></div></div></section>
    <footer className="top"><div className="wrap mute small">© Suspend-cy Studio · Pantas Group · <a href={mailHref("Hello Suspend-cy")}>{AGENCY_EMAIL}</a></div></footer>
  </div>;
}
