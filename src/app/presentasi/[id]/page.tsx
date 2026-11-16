import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buildDeck } from "@/lib/pitch/deck";
import { PitchDeck } from "@/components/pitch/PitchDeck";
export const dynamic = "force-dynamic";
/** Mode presentasi untuk meeting pitching (online: bagikan layar · offline: proyektor/TV). Owner & tim yang ditugaskan. Tema terang karena dilihat klien. */
export default async function Presentasi({ params }: { params: { id: string } }) {
  await requireRole(["owner", "tim"], `/presentasi/${params.id}`);
  const { data: ok } = await supabaseServer().rpc("can_work_on", { p_client: params.id });
  if (ok !== true) notFound();
  const deck = await buildDeck(supabaseAdmin(), params.id);
  return <main className="light pd-page present">
    {!deck.readiness.ready && <p className="pd-warn" role="status">Belum siap pitching: desain feed {deck.readiness.feed.designed}/{deck.readiness.feed.needed}{deck.readiness.mockup3d.required ? ` · mockup 3D ${deck.readiness.mockup3d.done}` : ""}. Lengkapi di halaman klien.</p>}
    <PitchDeck deck={deck} mode="present" />
  </main>;
}
