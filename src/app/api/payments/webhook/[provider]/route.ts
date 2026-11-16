import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { paymentProvider } from "@/lib/payments/provider";
import { kickJobs } from "@/lib/orchestrator/kick";
/**
 * POST /api/payments/webhook/:provider (xendit | midtrans | dummy). Tanda tangan/token diverifikasi dulu.
 * Nominal riil disimpan (paid_amount); Agent Finance (reconcile_payment di database) menandai kurang/lebih/dobel/telat.
 * Invoice lunas hanya bila total pembayaran riil ≥ tagihan → event invoice.paid → kuitansi & file final.
 * Idempoten: webhook berulang untuk pembayaran yang sudah lunas diabaikan.
 */
export async function POST(req: Request, { params }: { params: { provider: string } }) {
  let prov;
  try { prov = paymentProvider(params.provider); } catch { return NextResponse.json({ error: "provider tidak aktif" }, { status: 404 }); }
  if (prov.name === "manual") return NextResponse.json({ error: "manual tanpa webhook" }, { status: 404 });
  let r;
  try { r = await prov.parseWebhook(req); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 401 }); }
  const db = supabaseAdmin();
  const { data: p } = await db.from("payments").select("id,amount,status,invoice_id,invoices(client_id)").eq("provider", prov.name).eq("provider_ref", r.providerRef).maybeSingle();
  if (!p) {
    // referensi tak dikenal: catat untuk owner, balas 200 supaya gateway tidak mengulang terus
    await db.from("finance_anomalies").insert({ kind: "unknown_ref", actual: r.amount, detail: `${prov.name} ${r.providerRef} (${r.status}) tidak cocok dengan pembayaran mana pun` });
    return NextResponse.json({ ok: true, unknown: true });
  }
  if (p.status === "paid") return NextResponse.json({ ok: true, duplicate: true });
  if (r.status === "pending") return NextResponse.json({ ok: true, pending: true });
  await db.from("payments").update({ status: r.status, paid_amount: r.status === "paid" ? r.amount : null, method: r.method ?? null, raw: r.raw as Record<string, unknown>, paid_at: r.status === "paid" ? new Date().toISOString() : null }).eq("id", p.id);
  if (r.status === "expired") await db.from("finance_anomalies").upsert({ invoice_id: p.invoice_id, payment_id: p.id, kind: "expired", expected: p.amount, detail: "Sesi bayar kedaluwarsa; klien bisa membuat sesi baru dari portal." }, { onConflict: "payment_id,kind", ignoreDuplicates: true });
  await kickJobs();
  return NextResponse.json({ ok: true });
}
