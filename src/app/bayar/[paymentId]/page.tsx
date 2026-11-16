import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PublicHeader } from "@/components/PublicHeader";
import { ClaimPayment } from "@/components/PaymentClient";
import { PayButton } from "@/components/ClientActions";
import { TestimonialForm } from "@/components/testimonials/TestimonialForm";
import { rupiah, tglEn as tgl, jamEn as jam } from "@/lib/format";
/** Halaman bayar MANUAL (gratis): QRIS statis / transfer → unggah bukti → owner konfirmasi. QRIS boleh kosong. */
export const dynamic = "force-dynamic";
export default async function Bayar({ params }: { params: { paymentId: string } }) {
  const me = await requireRole(["klien", "owner"], `/bayar/${params.paymentId}`);
  const { data: p } = await supabaseServer().from("payments").select("id,amount,status,claimed_at,decision_note,paid_at,invoices(id,number,title,due_on,client_id)").eq("id", params.paymentId).maybeSingle();
  if (!p) notFound();                                         // RLS: hanya pembayaran milik klien ini
  const inv = (Array.isArray(p.invoices) ? p.invoices[0] : p.invoices) as { id: string; number: string; title: string; due_on: string | null; client_id: string };
  const admin = supabaseAdmin();
  const { data: s } = await admin.from("app_settings").select("value").eq("key", "payment").maybeSingle();
  const cfg = (s?.value ?? {}) as { qris_path?: string | null; bank_text?: string; note?: string };
  const qris = cfg.qris_path ? (await admin.storage.from("assets").createSignedUrl(cfg.qris_path, 900)).data?.signedUrl ?? null : null;
  // Testimoni: form terbuka begitu bukti bayar dikirim (atau gateway lunas), satu per invoice — hanya untuk klien
  let testi: null | { name: string; role: string; done: boolean } = null;
  if (me.role === "klien" && (p.claimed_at || p.status === "paid")) {
    const sb = supabaseServer();
    const [{ data: t }, { data: cc }, { data: cl }, { data: pc }] = await Promise.all([
      sb.from("testimonials").select("id").eq("invoice_id", inv.id).maybeSingle(),
      sb.from("client_contacts").select("pic_name").eq("client_id", inv.client_id).limit(1).maybeSingle(),
      sb.from("clients").select("name").eq("id", inv.client_id).maybeSingle(),
      sb.rpc("testimonial_slot", { p_client: inv.client_id }),
    ]);
    if (!t) testi = { name: (cc as { pic_name: string } | null)?.pic_name ?? "", role: `Owner, ${(cl as { name: string } | null)?.name ?? ""}`, done: !!((pc as { project_done: boolean }[] | null)?.[0]?.project_done) };
  }
  return <div className="light"><PublicHeader /><main className="wrap" style={{ maxWidth: 520, padding: "32px 16px 64px" }}>
    <p className="mute small"><Link href={`/portal/${inv.client_id}`}>Portal</Link> / Payment</p>
    <div className="card">
      <div className="mute small">{inv.number} · {inv.title}</div>
      <h1 style={{ margin: "6px 0" }}>{rupiah(Number(p.amount))}</h1>
      {inv.due_on && <p className="mute small">Due {tgl(inv.due_on)}</p>}
      {p.status === "paid" ? <><p><span className="tag ok">Paid</span> on {jam(p.paid_at)}</p><p>Payment received. Your final files are now available in the portal, and we have emailed you the link.</p><Link className="btn" href={`/portal/${inv.client_id}`}>Go to portal</Link></>
      : p.status === "failed" ? <><p><span className="tag bad">We could not confirm this payment yet</span></p>{p.decision_note && <p className="small">Note from our team: {p.decision_note}</p>}<p className="small mute">Please try again or contact us via WhatsApp.</p><PayButton invoiceId={inv.id} /></>
      : p.claimed_at ? <><p><span className="tag warn">Awaiting confirmation</span></p><p>Thank you, we received your confirmation on {jam(p.claimed_at)}. Our team is checking the transfer, which is usually completed on the same business day.</p></>
      : <>
        <div style={{ textAlign: "center", margin: "16px 0" }}>
          {qris ? <img src={qris} alt="Suspend-cy QRIS code" style={{ width: 260, maxWidth: "100%", background: "#fff", padding: 10, borderRadius: 12, border: "1px solid var(--line)" }} />
            : <div style={{ padding: 32, border: "1px dashed var(--line)", borderRadius: 12 }} className="mute">QRIS coming soon</div>}
          {qris && <p className="hint">Scan with any banking or e-wallet app. Enter the exact amount of {rupiah(Number(p.amount))}.</p>}
        </div>
        {cfg.bank_text && <p className="small" style={{ whiteSpace: "pre-line" }}><b>Or transfer to:</b><br />{cfg.bank_text}</p>}
        {cfg.note && <p className="mute small">{cfg.note}</p>}
        <ClaimPayment paymentId={p.id} clientId={inv.client_id} />
      </>}
    </div>
    {testi && <div className="card" style={{ marginTop: 16 }}><h2 style={{ marginTop: 0 }}>How has your experience with us been so far?</h2>
      <TestimonialForm clientId={inv.client_id} invoiceId={inv.id} defaults={{ name: testi.name, role: testi.role }} projectDone={testi.done} /></div>}
  </main></div>;
}
