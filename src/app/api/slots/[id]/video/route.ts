import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
import { slotClient } from "@/lib/agents/access";
import { kickJobs } from "@/lib/orchestrator/kick";
/**
 * GET  — footage slot, semua versi edit (URL video/thumbnail 1 jam), pustaka musik, status worker.
 * POST {note?, edl?} — antre edit: tanpa edl = proses otomatis penuh; dengan edl = revisi (render EDL suntingan).
 */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); const cid = await slotClient(params.id);
  const sb = supabaseServer(), admin = supabaseAdmin();
  const [foot, edits, music, last] = await Promise.all([
    must(await sb.from("slot_footage").select("id,role,ord,probe,note,created_at,assets(id,label,storage_path,url,mime,size_bytes)").eq("slot_id", params.id).order("ord")),
    must(await sb.from("video_edits").select("id,version,status,mode,edl,checks,engine,output_asset_id,thumb_asset_id,srt,duration_s,note,error,created_at,started_at,finished_at").eq("slot_id", params.id).order("version", { ascending: false }).limit(12)),
    must(await sb.from("music_tracks").select("id,title,artist,mood,energy,bpm,license").eq("active", true).order("title")),
    must(await admin.from("video_edits").select("finished_at,worker").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1))
  ]) as [{ assets: { storage_path: string | null; url: string | null } }[], { output_asset_id: string | null; thumb_asset_id: string | null }[], unknown[], { finished_at: string; worker: string }[]];
  const ids = edits.flatMap((e) => [e.output_asset_id, e.thumb_asset_id]).filter(Boolean) as string[];
  const paths = ids.length ? (must(await admin.from("assets").select("id,storage_path").in("id", ids)) as { id: string; storage_path: string }[]) : [];
  const url: Record<string, string> = {};
  await Promise.all(paths.map(async (a) => { const { data } = await admin.storage.from("assets").createSignedUrl(a.storage_path, 3600); if (data) url[a.id] = data.signedUrl; }));
  const footage = await Promise.all(foot.map(async (f) => ({ ...f, src: f.assets.url ?? (f.assets.storage_path ? (await admin.storage.from("assets").createSignedUrl(f.assets.storage_path, 3600)).data?.signedUrl ?? null : null) })));
  return { client_id: cid, footage, edits: edits.map((e) => ({ ...e, video_url: e.output_asset_id ? url[e.output_asset_id] ?? null : null, thumb_url: e.thumb_asset_id ? url[e.thumb_asset_id] ?? null : null })), music, worker: last[0] ?? null };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await slotClient(params.id);
  const b = await body<{ note?: string; edl?: unknown }>(req).catch(() => ({} as { note?: string; edl?: unknown }));
  const id = must(await supabaseServer().rpc("request_video_edit", { p_slot: params.id, p_note: b.note?.slice(0, 600) ?? null, p_edl: b.edl ?? null }));
  await kickJobs();
  return { id };
});
