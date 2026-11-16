import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buildDeck } from "@/lib/pitch/deck";
import { PitchDeck } from "@/components/pitch/PitchDeck";
import { MockupRequest } from "@/components/pitch/MockupRequest";
export const dynamic = "force-dynamic";
/** Portal klien: presentasi (rencana feed, mockup 3D, paket) + minta mockup 3D baru. Terbuka setelah tim menyiapkan desain. */
export default async function PortalPitch({ params }: { params: { clientId: string } }) {
  await requireRole(["klien", "owner"], `/portal/${params.clientId}/presentasi`);
  const { data: c } = await supabaseServer().from("clients").select("id,name").eq("id", params.clientId).maybeSingle();   // RLS: hanya klien sendiri
  if (!c) notFound();
  const deck = await buildDeck(supabaseAdmin(), params.clientId, { forClient: true });
  return <div className="light">
    <p className="mute small" style={{ padding: "12px 16px 0", margin: 0 }}><Link href={`/portal/${c.id}`}>Back to portal</Link></p>
    {deck.readiness.ready || deck.plan.length ? <PitchDeck deck={deck} mode="client" portalUrl={`/portal/${c.id}`} />
      : <main className="wrap" style={{ padding: "32px 16px" }}><div className="card"><h1>Your presentation is being prepared</h1><p className="mute">Our team is putting together the feed designs and mockups for {c.name}. We will let you know by email/WhatsApp as soon as it is ready.</p></div></main>}
    <main className="wrap" style={{ padding: "16px 16px 64px" }}><MockupRequest clientId={c.id} /></main>
  </div>;
}
