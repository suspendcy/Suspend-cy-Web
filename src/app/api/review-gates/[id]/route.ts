import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { resolveAssetHrefs } from "@/lib/design/agent";
/**
 * GET — isi satu gerbang feed untuk ditinjau: slot (copy final, desain terbaru, video terbaru), riwayat ronde & catatan.
 * Akses dicek dengan RLS (klien hanya melihat gerbang client_review miliknya), isi dibaca dengan service role.
 */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  const me = await apiRole(["owner", "tim", "klien"]);
  const g = must(await supabaseServer().from("review_gates").select("id,client_id,target_type,target_id,gate,status,round,round_limit,period,note,summary,extra,extra_confirmed,created_at,decided_at").eq("id", params.id).maybeSingle()) as { client_id: string; target_type: string; target_id: string; gate: string; period: string; summary: { slots?: { slot_id: string }[] } } | null;
  if (!g || g.target_type !== "feed") throw new HttpError(404, "Review tidak ditemukan");
  const db = supabaseAdmin(), ids = (g.summary.slots ?? []).map((s) => s.slot_id);
  const [slots, designs, videos, history, items, st] = await Promise.all([
    must(await db.from("content_calendar").select("id,publish_at,format,pillar,theme,copy,status").in("id", ids).order("publish_at")),
    must(await db.from("designs_latest").select("slot_id,frame,svg,width,height,status").in("slot_id", ids).order("frame")),
    must(await db.from("video_edits").select("slot_id,version,status,output_asset_id,thumb_asset_id,duration_s").in("slot_id", ids).in("status", me.role === "klien" ? ["approved", "review"] : ["review", "changes", "approved"]).order("version", { ascending: false })),
    must(await db.from("review_gates").select("id,gate,status,round,round_limit,note,extra,extra_confirmed,decided_at,created_at").eq("target_type", "feed").eq("target_id", g.target_id).in("gate", me.role === "klien" ? ["client_review"] : ["internal_qc", "client_review"]).order("created_at")),
    must(await db.from("review_items").select("id,gate_id,slot_id,target,note,routed_at,resolved_at,created_at").eq("client_id", g.client_id).order("created_at")),
    must(await db.from("strategies").select("plan").eq("id", g.target_id).single())
  ]) as [{ id: string; copy: Record<string, unknown> | null }[], { slot_id: string; frame: number; svg: string; width: number; height: number }[], { slot_id: string; output_asset_id: string | null }[], { id: string }[], { gate_id: string }[], { plan: { pillars: unknown[]; weeks: unknown[] } }];
  const svgs = await resolveAssetHrefs(db, designs.map((d) => d.svg), 3600);
  const vid = new Map<string, { slot_id: string; output_asset_id: string | null }>(); videos.forEach((v) => { if (!vid.has(v.slot_id)) vid.set(v.slot_id, v); });
  const vurl: Record<string, string> = {};
  const vas = Array.from(vid.values()).map((v) => v.output_asset_id).filter(Boolean) as string[];
  if (vas.length) { const rows = must(await db.from("assets").select("id,storage_path").in("id", vas)) as { id: string; storage_path: string }[]; for (const a of rows) { const { data } = await db.storage.from("assets").createSignedUrl(a.storage_path, 3600); if (data) vurl[a.id] = data.signedUrl; } }
  const gateIds = new Set(history.map((h) => h.id));
  return {
    gate: g, history, items: items.filter((i) => gateIds.has(i.gate_id)), strategy: { pillars: st.plan.pillars, weeks: st.plan.weeks },
    slots: slots.map((s) => { const c = (s.copy ?? {}) as Record<string, unknown>; const ds = designs.map((d, k) => ({ ...d, svg: svgs[k] })).filter((d) => d.slot_id === s.id); const v = vid.get(s.id);
      return { ...s, copy: { hook: c.hook ?? "", caption: c.caption ?? "", cta: c.cta ?? "", hashtags: c.hashtags ?? [] }, frames: ds, video: v ? { ...v, url: v.output_asset_id ? vurl[v.output_asset_id] ?? null : null } : null }; })
  };
});
