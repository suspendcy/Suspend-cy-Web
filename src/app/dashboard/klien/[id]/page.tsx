import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { TaskStatus } from "@/components/TaskStatus";
import { Meetings } from "@/components/Meetings";
import { ClientStyle } from "@/components/client-style/ClientStyle";
import { DesignStudio } from "@/components/design/DesignStudio";
import { aiEnabled } from "@/lib/agents/llm";
import { igEnabled } from "@/lib/integrations/instagram";
import { DEFAULT_RULES, type Rules } from "@/lib/house-style";
import { STATUS_LABEL, STAGES, TASK_LABEL, tgl } from "@/lib/format";
export default async function ClientDetail({ params }: { params: { id: string } }) {
  const me = (await getMe())!, sb = supabaseServer();
  const [{ data: c }, { data: kit }, { data: tasks }, { data: contact }, { data: svcs }, { data: meets }, { data: intake }, { data: spec }, { data: versions }, { data: ig }, { count: shots }, { data: hs }] = await Promise.all([
    sb.from("clients").select("*").eq("id", params.id).maybeSingle(),
    sb.from("brand_profiles").select("logo_mode,wordmark,palette,grading,typography,voice,completeness").eq("client_id", params.id).maybeSingle(),
    sb.from("tasks").select("id,title,step,status,due").eq("client_id", params.id).order("step").order("created_at"),
    sb.from("client_contacts").select("pic_name,email,whatsapp").eq("client_id", params.id).maybeSingle(),   // RLS: hanya owner
    sb.from("client_services").select("services(name)").eq("client_id", params.id),
    sb.from("meetings").select("id,title,mode,starts_at,location,meet_url,status,calendar_event_id").eq("client_id", params.id).order("starts_at"),
    sb.from("brand_intake").select("*").eq("client_id", params.id).maybeSingle(),
    sb.from("creative_specs").select("id,version,spec,overrides,weight_client,source,notes,created_at").eq("client_id", params.id).eq("kind", "client").eq("is_active", true).maybeSingle(),
    sb.from("creative_specs").select("id,version,source,notes,weight_client,is_active,created_at").eq("client_id", params.id).eq("kind", "client").order("version", { ascending: false }).limit(30),
    sb.from("ig_status").select("*").eq("client_id", params.id).maybeSingle(),
    sb.from("assets").select("id", { count: "exact", head: true }).eq("client_id", params.id).eq("kind", "social"),
    sb.from("house_style").select("rules,schema_version").is("client_id", null).eq("is_active", true).maybeSingle()
  ]);
  const rules = (hs && hs.schema_version >= 2 ? hs.rules : DEFAULT_RULES) as Rules;
  if (!c) notFound();
  const pal = (kit?.palette ?? {}) as Record<string, string>;
  return <>
    <p className="mute small"><Link href="/dashboard/klien">Klien</Link> / {c.name}</p>
    <div className="row sp"><h1>{c.name}</h1><span className="tag">{STATUS_LABEL[c.status]}</span></div>
    <p className="mute">{c.business_type} · tahap: {STAGES[Math.min(c.stage, 15)]}{c.internal_no_fee ? " · klien internal tanpa fee (tidak masuk Keuangan)" : ""}</p>
    <div className="grid g2" style={{ margin: "16px 0" }}>
      <div className="card"><h3>Kontak & layanan</h3>
        {me.role === "owner" && contact ? <p className="small">{contact.pic_name}<br />{contact.email}<br />{contact.whatsapp}</p> : <p className="mute small">Kontak PIC hanya terlihat oleh owner.</p>}
        <p className="small">{(svcs ?? []).map((s: { services: { name: string } | { name: string }[] | null }) => (Array.isArray(s.services) ? s.services[0] : s.services)?.name).filter(Boolean).join(", ") || "–"}</p></div>
      <div className="card"><div className="row sp"><h3>Brand kit</h3><span className="small">{kit?.completeness ?? 0}%</span></div>
        <div className="row" style={{ gap: 0, borderRadius: 8, overflow: "hidden", height: 28, margin: "8px 0" }}>{Object.values(pal).map((v) => <i key={v} style={{ flex: 1, height: 28, background: v }} />)}</div>
        <p className="small mute">{kit?.logo_mode === "text" ? `Logo teks: ${kit.wordmark ?? "–"}` : "Logo file"} · grading {(kit?.grading as { preset?: string })?.preset ?? "–"} · tipografi {(kit?.typography as { preset?: string })?.preset ?? "–"}</p>
        {kit?.voice && <p className="small">“{kit.voice}”</p>}</div>
    </div>
    <ClientStyle clientId={c.id} clientName={c.name} intake={intake} spec={spec} versions={versions ?? []} ig={ig} screenshots={shots ?? 0}
      engines={{ ai: aiEnabled(), instagram_api: igEnabled() }} compositions={rules.design.compositions.map((x) => x.name)} gradings={rules.video.grading.map((x) => x.preset)} />
    <DesignStudio clientId={c.id} isOwner={me.role === "owner"} />
    <section className="card" style={{ marginBottom: 16 }}><h2>Jadwal pitching & meeting</h2>
      {c.intake_path === "footage" ? <p className="mute small">Klien ini memilih kirim footage (tanpa pitching). Jadwal tetap bisa dibuat bila perlu.</p> : null}
      <Meetings clientId={c.id} items={meets ?? []} /></section>
    <section className="card"><h2>Tugas</h2><div className="tbl"><table><thead><tr><th>Tahap</th><th>Tugas</th><th>Tenggat</th><th>Status</th></tr></thead><tbody>
      {(tasks ?? []).map((t: { id: string; title: string; step: number | null; status: string; due: string | null }) => <tr key={t.id}><td className="small">{t.step ?? "–"}</td><td>{t.title}</td><td className="small">{tgl(t.due)}</td><td><TaskStatus id={t.id} status={t.status} role={me.role} /></td></tr>)}
    </tbody></table>{!tasks?.length && <p className="mute">Tugas awal dibuat otomatis oleh orchestrator setelah klien masuk.</p>}</div><p className="hint">Status: {Object.values(TASK_LABEL).join(" → ")}</p></section>
  </>;
}
