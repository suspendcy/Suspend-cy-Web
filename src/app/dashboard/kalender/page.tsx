import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { defaultPeriod } from "@/lib/agents/content";
import { aiEnabled } from "@/lib/agents/llm";
import { CalendarBoard } from "@/components/content/CalendarBoard";
import { ReviewBoard } from "@/components/review/ReviewBoard";
import { SchedulerBoard } from "@/components/publish/SchedulerBoard";
/** Kalender konten: owner melihat semua klien; tim hanya klien yang ditugaskan (RLS can_work_on). */
export default async function Kalender({ searchParams }: { searchParams: { client?: string; month?: string } }) {
  const me = await requireRole(["owner", "tim"], "/dashboard/kalender");
  const { data } = await supabaseServer().from("clients").select("id,name").in("status", ["active", "onboarding", "paused"]).order("name");
  const clients = (data ?? []) as { id: string; name: string }[];
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.month ?? "") ? searchParams.month! : defaultPeriod();
  const clientId = clients.some((c) => c.id === searchParams.client) ? searchParams.client! : clients.length === 1 ? clients[0].id : "";
  return <>
    <div className="row sp"><h1>Kalender</h1><span className={`tag ${aiEnabled() ? "ok" : "sim"}`}>{aiEnabled() ? "Copywriter: AI + contoh tulisan" : "Copywriter: template · AI nonaktif"}</span></div>
    <p className="mute">Slot konten dari strategi yang disetujui. Klik slot untuk menulis atau meninjau hook, caption, CTA, dan naskah. Copy baru masuk antrean review dulu sebelum diproduksi.</p>
    <ReviewBoard clientId={clientId} month={month} isOwner={me.role === "owner"} />
    <SchedulerBoard clientId={clientId} month={month} isOwner={me.role === "owner"} />
    <CalendarBoard clients={clients} month={month} clientId={clientId} isOwner={me.role === "owner"} />
  </>;
}
