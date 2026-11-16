import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
/** Kembali dari halaman bayar gateway. Status lunas dikonfirmasi lewat webhook, bukan dari halaman ini. */
export default function Selesai({ searchParams }: { searchParams: { gagal?: string } }) {
  const gagal = !!searchParams.gagal;
  return <div className="light"><PublicHeader /><main className="wrap" style={{ padding: "48px 16px", maxWidth: 560 }}>
    <div className="card"><h1>{gagal ? "Payment not completed" : "Thank you!"}</h1>
      <p>{gagal ? "No funds were deducted. Please try again from the portal, or choose a manual transfer." : "Once the bank/QRIS confirms, your invoice is marked as paid automatically, a receipt is emailed to you, and your final files are unlocked in the portal. This usually takes just a few minutes."}</p>
      <Link className="btn" href="/portal">Back to portal</Link></div></main></div>;
}
