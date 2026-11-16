import { requireRole } from "@/lib/auth";
import { FinanceDashboard } from "@/components/finance/FinanceDashboard";
/** Keuangan — khusus owner (tim tidak punya akses; RLS juga menolak). */
export default async function Keuangan() {
  await requireRole(["owner"], "/dashboard/keuangan");
  return <>
    <h1>Keuangan</h1>
    <p className="mute">Invoice, pembayaran, anomali, biaya tim, dan bagi hasil. Agent Finance mencocokkan setiap pembayaran dengan tagihannya; yang janggal muncul di daftar anomali.</p>
    <FinanceDashboard />
  </>;
}
