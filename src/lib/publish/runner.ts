import type { Ctx, Job } from "@/lib/orchestrator/types";
import { GraphFail, graphClient, containerParams, childParams, RETRY_MIN, MAX_POLLS, type Fetcher, type PubMedia } from "./graph";
/**
 * Job publish_slot: berjalan tepat di publish_at (job tertunda), idempoten per versi jadwal.
 * Status disimpan di slot (container, anak carousel, media id) supaya retry melanjutkan, bukan mengulang dari nol,
 * dan unggahan yang sebenarnya sudah terbit tidak terbit dua kali.
 */
type Slot = {
  id: string; client_id: string; title: string | null; format: string; publish_at: string; publish_status: string; publish_version: number; publish_mode: string;
  publish_media: { asset_id: string; type: "image" | "video"; role?: string }[]; publish_caption: string | null; publish_attempts: number;
  ig_container_id: string | null; ig_children: string[] | null; ig_media_id: string | null;
};
type Conn = { ig_user_id: string; access_token: string; via: string; can_publish: boolean; revoked_at: string | null; username: string | null };
const IG_LINK = /^https:\/\/(www\.)?instagram\.com\//;

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

export async function publishSlot(job: Job, ctx: Ctx, f: Fetcher) {
  const slotId = String(job.payload.slot_id ?? ""), ver = Number(job.payload.version ?? -1), poll = Number(job.payload.poll ?? 0);
  const s = await must<Slot | null>(ctx.db.from("content_calendar").select("id,client_id,title,format,publish_at,publish_status,publish_version,publish_mode,publish_media,publish_caption,publish_attempts,ig_container_id,ig_children,ig_media_id").eq("id", slotId).maybeSingle());
  if (!s) return { skipped: "slot sudah dihapus" };
  if (s.publish_version !== ver) return { skipped: "jadwal sudah diganti (versi lama)" };
  if (!["scheduled", "processing"].includes(s.publish_status)) return { skipped: `status ${s.publish_status}` };

  const plog = (step: string, ok: boolean, msg: string, code?: string | null, detail?: unknown) => must(ctx.db.rpc("publog", { p_slot: s.id, p_step: step, p_ok: ok, p_msg: msg, p_code: code ?? null, p_detail: detail ?? {} }));
  const upd = (v: Record<string, unknown>) => must(ctx.db.from("content_calendar").update({ ...v, updated_at: new Date().toISOString() }).eq("id", s.id));
  const notify = (aud: "team" | "client", kind: string, title: string, body: string, link: string) => must(ctx.db.rpc("notify", { p_client: s.client_id, p_audience: aud, p_kind: kind, p_title: title, p_body: body, p_link: link }));
  const requeue = async (minutes: number, extra: Record<string, unknown>, tag: string) => {
    await must(ctx.db.from("jobs").upsert({ type: "publish_slot", client_id: s.client_id, payload: { slot_id: s.id, version: ver, ...extra }, max_attempts: 3,
      run_after: new Date(Date.now() + minutes * 60e3).toISOString(), idem_key: `pub-${s.id}-v${ver}-${tag}` }, { onConflict: "idem_key", ignoreDuplicates: true }));
  };
  const name = s.title ? `"${s.title}"` : "konten";
  const kal = `/dashboard/kalender?client=${s.client_id}`;

  const conn = await must<Conn | null>(ctx.db.from("ig_connections").select("ig_user_id,access_token,via,can_publish,revoked_at,username").eq("client_id", s.client_id).maybeSingle());
  const auto = s.publish_mode === "auto" && s.format !== "ads" && !!conn && conn.via === "facebook_page" && conn.can_publish && !conn.revoked_at;

  // Simulasi (uji alur tanpa memposting sungguhan)
  if (process.env.PUBLISH_DRY_RUN === "on") {
    await upd({ status: "published", publish_status: "published", ig_media_id: `SIMULASI-${Date.now()}`, published_at: new Date().toISOString(), publish_error: null });
    await plog("simulasi", true, "SIMULASI: PUBLISH_DRY_RUN=on, tidak ada yang diunggah ke Instagram");
    return { simulated: true };
  }
  // Manual: waktunya tayang → tim unggah sendiri lalu tempel tautannya
  if (!auto) {
    await upd({ publish_status: "manual_due" });
    const why = s.format === "ads" ? "slot iklan ditayangkan lewat Ads Manager" : !conn ? "Instagram klien belum tersambung" : conn.via !== "facebook_page" ? "sambungan Instagram belum lewat Facebook Page" : "izin publikasi belum aktif";
    await plog("manual", true, `Waktunya tayang, unggah manual (${why})`);
    await notify("team", "publish.manual", `Waktunya unggah ${name}`, `Jadwal ${new Date(s.publish_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB. ${why}. Unggah manual, lalu tempel tautan postingannya di Kalender.`, kal);
    return { manual: why };
  }

  const g = graphClient(conn!.access_token, f), ig = conn!.ig_user_id, caption = s.publish_caption ?? "";
  try {
    let mediaId = s.ig_media_id;
    if (!mediaId) {
      let container = s.ig_container_id;
      if (!container) {
        if (!(s.ig_children ?? []).length) {
          const q = await g.quota(ig), u = q.data?.[0];
          if (u?.config?.quota_total && u.quota_usage >= u.config.quota_total) throw new GraphFail("quota", "quota", `Kuota unggah API habis (${u.quota_usage}/${u.config.quota_total} dalam 24 jam). Dicoba lagi otomatis.`);
          await plog("quota", true, `Kuota unggah: ${u?.quota_usage ?? "?"}/${u?.config?.quota_total ?? 100} dalam 24 jam`);
        }
        const media = await signMedia(ctx, s);
        const main = media.filter((m) => m.role !== "cover"), cover = media.find((m) => m.role === "cover")?.url;
        if (s.format === "carousel") {
          let kids = s.ig_children ?? [];
          if (!kids.length) {
            kids = [];
            for (const m of main) kids.push((await g.create(ig, childParams(m))).id);
            await upd({ ig_children: kids, publish_status: "processing" });
            await plog("container", true, `${kids.length} slide carousel dikirim ke Instagram`);
          }
          for (const k of kids) {
            const st = await g.status(k);
            if (st.status_code === "IN_PROGRESS") return await waitMore(poll);
            if (st.status_code === "EXPIRED") { await upd({ ig_children: [] }); throw new GraphFail("transient", "expired", "Container slide kedaluwarsa (lebih dari 24 jam). Dibuat ulang."); }
            if (st.status_code === "ERROR") throw new GraphFail("media", "container", `Salah satu slide gagal diproses Instagram: ${st.status ?? ""}`.trim());
          }
          container = (await g.create(ig, { media_type: "CAROUSEL", children: kids.join(","), caption })).id;
        } else {
          if (!main[0]) throw new GraphFail("media", "media", "File final tidak ditemukan di slot ini");
          container = (await g.create(ig, containerParams(s.format, main[0], caption, { cover }))).id;
        }
        await upd({ ig_container_id: container, publish_status: "processing" });
        await plog("container", true, `Container dibuat (${s.format})`, null, { container });
      }
      const st = await g.status(container);
      if (st.status_code === "IN_PROGRESS") return await waitMore(poll);
      if (st.status_code === "EXPIRED") { await upd({ ig_container_id: null, ig_children: [] }); throw new GraphFail("transient", "expired", "Container kedaluwarsa (lebih dari 24 jam). Dibuat ulang."); }
      if (st.status_code === "ERROR") throw new GraphFail("media", "container", `Instagram gagal memproses file. ${st.status ?? ""}`.trim());
      if (st.status_code === "PUBLISHED") {
        // respons publish sebelumnya hilang: cari postingan yang sudah terbit, jangan terbitkan dua kali
        const r = await g.recent(ig), head = caption.slice(0, 60);
        mediaId = (r.data.find((x) => (x.caption ?? "").slice(0, 60) === head) ?? r.data[0])?.id ?? null;
        await plog("status", true, "Container sudah terbit sebelumnya, tidak diunggah ulang");
      } else {
        mediaId = (await g.publish(ig, container)).id;
      }
      if (!mediaId) throw new GraphFail("transient", "lost", "Postingan terbit tetapi ID-nya belum terbaca. Dicek lagi otomatis.");
      await upd({ ig_media_id: mediaId });
      await plog("publish", true, "Terbit di Instagram", null, { media_id: mediaId });
    }
    let permalink: string | null = null;
    try { permalink = (await g.media(mediaId)).permalink ?? null; } catch { /* permalink opsional; postingan sudah terbit */ }
    await upd({ status: "published", publish_status: "published", permalink: permalink && IG_LINK.test(permalink) ? permalink : null, published_at: new Date().toISOString(), publish_error: null, next_try_at: null });
    await plog("permalink", true, permalink ? `Tautan: ${permalink}` : "Terbit, tautan belum terbaca");
    return { published: mediaId, permalink };
  } catch (e) {
    if (!(e instanceof GraphFail)) throw e;                     // galat database/kode → runner orchestrator yang mengulang
    return await onFail(e);
  }

  async function waitMore(n: number) {
    if (n >= MAX_POLLS) return await onFail(new GraphFail("transient", "timeout", "Instagram terlalu lama memproses file (lebih dari 20 menit)."));
    if (n === 0) await plog("status", true, "Instagram masih memproses file, dicek tiap 30 detik");
    await requeue(0.5, { poll: n + 1 }, `poll${n + 1}`);
    return { waiting: n + 1 };
  }
  async function onFail(e: GraphFail) {
    const attempt = s!.publish_attempts + 1, retryable = e.kind === "transient" || e.kind === "quota";
    if (e.kind === "token") {
      await must(ctx.db.from("ig_connections").update({ can_publish: false, last_error: e.message, checked_at: new Date().toISOString() }).eq("client_id", s!.client_id));
      await notify("client", "ig.reconnect", "Mohon sambungkan ulang Instagram", "Akses unggah otomatis ke Instagram Anda terputus. Sambungkan ulang lewat portal supaya jadwal konten tetap jalan.", `/portal/${s!.client_id}/brand-kit`);
    }
    if (retryable && attempt <= RETRY_MIN.length) {
      const wait = e.kind === "quota" ? 60 : RETRY_MIN[attempt - 1];
      await upd({ publish_attempts: attempt, publish_error: e.message, next_try_at: new Date(Date.now() + wait * 60e3).toISOString() });
      await plog("retry", false, `${e.message} Percobaan ${attempt}/${RETRY_MIN.length}, lagi dalam ${wait} menit.`, e.code, e.raw);
      await requeue(wait, { try: attempt }, `try${attempt}`);
      if (attempt === 3) await notify("team", "publish.retry", `Unggahan ${name} tertunda`, `${e.message} Sudah ${attempt} kali dicoba, sistem masih mencoba.`, kal);
      return { retry: attempt, in_min: wait };
    }
    await upd({ publish_status: "failed", publish_attempts: attempt, publish_error: e.message, next_try_at: null });
    await plog("failed", false, e.message, e.code, e.raw);
    await notify("team", "publish.failed", `Gagal unggah ${name}`, `${e.message} Buka Kalender untuk mencoba lagi, menjadwal ulang, atau unggah manual.`, kal);
    return { failed: e.code, message: e.message };
  }
}

async function signMedia(ctx: Ctx, s: Slot): Promise<PubMedia[]> {
  const ids = s.publish_media.map((m) => m.asset_id);
  if (!ids.length) throw new GraphFail("media", "media", "Belum ada file final di slot ini");
  const rows = await must<{ id: string; storage_path: string | null; mime: string | null }[]>(ctx.db.from("assets").select("id,storage_path,mime").in("id", ids));
  const out: PubMedia[] = [];
  for (const m of s.publish_media) {
    const a = rows.find((r) => r.id === m.asset_id);
    if (!a?.storage_path) throw new GraphFail("media", "media", "File final harus diunggah ke penyimpanan (bukan tautan Drive) supaya bisa diambil Instagram");
    if (m.type === "image" && a.mime && !/jpe?g/i.test(a.mime)) throw new GraphFail("media", "media", "Gambar untuk Instagram harus JPEG. Siapkan ulang di cek akhir.");
    const sig = await ctx.db.storage!.from("assets").createSignedUrl(a.storage_path, 7200);
    if (!sig.data?.signedUrl) throw new GraphFail("transient", "sign", "Tautan file sementara gagal dibuat");
    out.push({ type: m.type, url: sig.data.signedUrl, role: m.role });
  }
  return out;
}
