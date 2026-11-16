import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { PublicHeader } from "@/components/PublicHeader";
import { FeedReview } from "@/components/review/FeedReview";
import { NotificationBell } from "@/components/review/NotificationBell";
/** Gerbang 2 — klien meninjau feed per konten: setujui semua atau beri catatan revisi (dihitung terhadap jatah revisi paket). */
export default async function PortalReview({ params }: { params: { clientId: string; gateId: string } }) {
  await requireRole(["klien", "owner"], `/portal/${params.clientId}/review/${params.gateId}`);
  return <div className="light"><PublicHeader /><main className="wrap" style={{ padding: "24px 16px 64px" }}>
    <div className="row sp"><p className="mute small" style={{ margin: 0 }}><Link href={`/portal/${params.clientId}`}>Back to portal</Link></p><NotificationBell /></div>
    <p className="mute">Click an image to see its caption, other slides, or video. Add notes only to the content that needs changes; everything else will be treated as approved.</p>
    <FeedReview gateId={params.gateId} mode="client" />
  </main></div>;
}
