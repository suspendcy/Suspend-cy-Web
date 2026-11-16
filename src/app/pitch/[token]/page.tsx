import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buildDeck, hashToken } from "@/lib/pitch/deck";
import { PitchDeck } from "@/components/pitch/PitchDeck";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Presentation · Suspend-cy", robots: { index: false, follow: false } };
/** Tautan pitching untuk klien (tanpa login). Token disimpan sebagai hash; bisa kedaluwarsa dan dicabut. */
export default async function PitchPublic({ params }: { params: { token: string } }) {
  const db = supabaseAdmin(), h = hashToken(params.token);
  const { data: link } = await db.from("pitch_links").select("id,client_id,expires_at,revoked,views").eq("token_hash", h).maybeSingle();
  const bad = !link || link.revoked || new Date(link.expires_at) < new Date();
  if (bad) return <main className="light" style={{ display: "grid", placeItems: "center", padding: 24 }}><div className="card" style={{ maxWidth: 460 }}><h1>This link is no longer active</h1><p className="mute">Presentation links are valid for a limited time. Ask the Suspend-cy team for a new link via WhatsApp and we will resend it right away.</p></div></main>;
  await db.from("pitch_links").update({ views: link.views + 1, last_viewed_at: new Date().toISOString() }).eq("id", link.id);
  const deck = await buildDeck(db, link.client_id, { forClient: true });
  return <main className="light pd-page"><PitchDeck deck={deck} mode="client" portalUrl={`/portal/${link.client_id}`} /></main>;
}
