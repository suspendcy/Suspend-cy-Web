import { notFound, redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { signDummy } from "@/lib/payments/dummy";
import { rupiah } from "@/lib/format";
/**
 * HALAMAN GATEWAY DUMMY — pengganti halaman Xendit/Midtrans selama pengembangan.
 * Tombol di bawah memanggil webhook /api/payments/webhook/dummy dengan tanda tangan HMAC, persis seperti gateway sungguhan.
 * Nonaktif otomatis bila PAYMENT_PROVIDER bukan "dummy".
 */
export const dynamic = "force-dynamic";
export default async function DummyPay({ params, searchParams }: { params: { paymentId: string }; searchParams: { done?: string } }) {
  if ((process.env.PAYMENT_PROVIDER ?? "dummy") !== "dummy") notFound();
  const { data: p } = await supabaseAdmin().from("payments").select("id,amount,status,provider_ref,invoices(number,title,client_id)").eq("id", params.paymentId).maybeSingle();
  if (!p) notFound();
  const inv = (Array.isArray(p.invoices) ? p.invoices[0] : p.invoices) as { number: string; title: string; client_id: string } | null;
  async function simulate(fd: FormData) {
    "use server";
    const status = fd.get("status") === "paid" ? "paid" : "failed";
    const body = JSON.stringify({ provider_ref: p!.provider_ref, status, amount: Number(p!.amount), method: "qris" });
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    await fetch(`${site}/api/payments/webhook/dummy`, { method: "POST", headers: { "content-type": "application/json", "x-dummy-signature": signDummy(body) }, body, cache: "no-store" });
    redirect(`/bayar/dummy/${p!.id}?done=${status}`);
  }
  const final = searchParams.done ?? (p.status !== "pending" ? p.status : null);
  return <div className="light"><main className="wrap" style={{ maxWidth: 460, padding: "48px 16px" }}>
    <p className="sim-note"><b>Payment simulation.</b> This is not a real gateway and no money is transferred. Change PAYMENT_PROVIDER when a gateway (Xendit/Midtrans/Tripay) is ready.</p>
    <div className="card" style={{ marginTop: 16 }}>
      <div className="mute small">{inv?.number} · {inv?.title}</div><h1 style={{ marginTop: 6 }}>{rupiah(Number(p.amount))}</h1>
      {final ? <><p>{final === "paid" ? <span className="tag ok">Payment successful</span> : <span className="tag bad">Payment failed</span>}</p>
        <a className="btn" href={inv ? `/portal/${inv.client_id}` : "/portal"}>Back to portal</a></>
        : <form action={simulate} className="row" style={{ marginTop: 12 }}><button className="btn" name="status" value="paid">Simulate success</button><button className="btn ghost" name="status" value="failed">Simulate failure</button></form>}
    </div>
  </main></div>;
}
