import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
import { resolveAssetHrefs } from "@/lib/design/agent";
import { metaEnabled } from "@/lib/integrations/meta";
import { composeCaption } from "@/lib/publish/graph";
/**
 * GET /api/publish?client=&month=YYYY-MM — papan Scheduler (owner & tim yang ditugaskan):
 * sambungan IG, slot bulan itu + desain/video final terbaru + caption tersusun + log terakhir.
 */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url), cid = u.searchParams.get("client") ?? "", month = u.searchParams.get("month") ?? "";
  if (!cid) throw new HttpError(400, "Pilih klien dulu");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "Bulan tidak valid");
  await assertCanWork(cid);
  const sb = supabaseServer(), admin = supabaseAdmin();
  const [y, m] = month.split("-").map(Number), from = new Date(Date.UTC(y, m - 1, 1) - 7 * 3600e3).toISOString(), to = new Date(Date.UTC(y, m, 1) - 7 * 3600e3).toISOString();
  const slots = must(await sb.from("content_calendar")
    .select("id,title,format,pillar,theme,period,publish_at,status,copy,copy_status,publish_mode,publish_status,publish_version,publish_media,publish_caption,final_checks,permalink,published_at,publish_attempts,publish_error,next_try_at")
    .eq("client_id", cid).gte("publish_at", from).lt("publish_at", to).order("publish_at")) as { id: string; copy: Parameters<typeof composeCaption>[0]; publish_caption: string | null; publish_media: { asset_id: string }[] }[];
  const ids = slots.map((s) => s.id);
  const [conn, designs, videos, logs, done] = await Promise.all([
    sb.rpc("ig_connection_info", { p_client: cid }),
    ids.length ? sb.from("designs_latest").select("id,slot_id,frame,width,height,svg,status,version").in("slot_id", ids).order("frame") : Promise.resolve({ data: [], error: null }),
    ids.length ? sb.from("video_edits").select("id,slot_id,version,status,output_asset_id,thumb_asset_id,duration_s").in("slot_id", ids).eq("status", "approved").order("version", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    ids.length ? sb.from("publish_logs").select("slot_id,step,ok,message,code,at").in("slot_id", ids).order("at", { ascending: false }).limit(300) : Promise.resolve({ data: [], error: null }),
    sb.from("period_completions").select("period,done_at,source").eq("client_id", cid).eq("period", month).maybeSingle(),
  ]);
  const ds = (designs.data ?? []) as { slot_id: string; svg: string }[];
  const svgs = await resolveAssetHrefs(admin, ds.map((d) => d.svg));
  // URL baca 1 jam untuk video final, thumbnail, dan file final yang sudah dipilih
  const vids = (videos.data ?? []) as { slot_id: string; output_asset_id: string | null; thumb_asset_id: string | null }[];
  const assetIds = Array.from(new Set([...vids.flatMap((v) => [v.output_asset_id, v.thumb_asset_id]), ...slots.flatMap((s) => (s.publish_media ?? []).map((x) => x.asset_id))].filter(Boolean))) as string[];
  const url: Record<string, string> = {};
  if (assetIds.length) {
    const rows = (await admin.from("assets").select("id,storage_path,url,client_id").in("id", assetIds)).data as { id: string; storage_path: string | null; url: string | null; client_id: string | null }[] ?? [];
    await Promise.all(rows.filter((a) => a.client_id === cid).map(async (a) => { url[a.id] = a.url ?? (a.storage_path ? (await admin.storage.from("assets").createSignedUrl(a.storage_path, 3600)).data?.signedUrl ?? "" : ""); }));
  }
  const lg = (logs.data ?? []) as { slot_id: string }[];
  return {
    connection: (conn.data as unknown[] | null)?.[0] ?? null, meta_enabled: metaEnabled(), dry_run: process.env.PUBLISH_DRY_RUN === "on",
    period_done: done.data ?? null,
    slots: slots.map((s) => {
      const myVid = vids.find((v) => v.slot_id === s.id);
      return {
        ...s, caption_draft: s.publish_caption ?? composeCaption(s.copy),
        designs: ds.map((d, i) => ({ ...d, svg: svgs[i] })).filter((d) => d.slot_id === s.id),
        video: myVid ? { ...myVid, url: myVid.output_asset_id ? url[myVid.output_asset_id] ?? null : null, thumb_url: myVid.thumb_asset_id ? url[myVid.thumb_asset_id] ?? null : null } : null,
        media_urls: Object.fromEntries((s.publish_media ?? []).map((x) => [x.asset_id, url[x.asset_id] ?? null])),
        logs: lg.filter((l) => l.slot_id === s.id).slice(0, 12),
      };
    }),
  };
});
