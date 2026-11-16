/**
 * Meta Graph API — publikasi konten Instagram (akun Business/Creator yang terhubung ke Facebook Page).
 * Alur resmi: buat media container → tunggu status FINISHED → media_publish → ambil permalink.
 * Batasan Instagram yang dicek di sini maupun di database: caption ≤ 2.200 karakter, ≤ 30 hashtag,
 * ≤ 20 mention, carousel 2–10 item, gambar harus JPEG di URL publik (kami pakai signed URL 2 jam),
 * 100 postingan lewat API per 24 jam per akun (dicek via content_publishing_limit).
 * Modul ini murni (fetch disuntik) supaya bisa diuji tanpa jaringan.
 */
export const graphVersion = () => process.env.META_GRAPH_VERSION || "v23.0";
export const GRAPH = (path: string) => `https://graph.facebook.com/${graphVersion()}/${path.replace(/^\//, "")}`;

export type GraphError = { message: string; type?: string; code?: number; error_subcode?: number; is_transient?: boolean; error_user_msg?: string; fbtrace_id?: string };
export type Fetcher = (url: string, init?: { method?: string; body?: URLSearchParams }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export class GraphFail extends Error {
  constructor(public kind: Kind, public code: string, msg: string, public raw?: unknown) { super(msg); }
}
/** transient = coba lagi otomatis · token = sambungan perlu diperbarui · media = file/caption harus diperbaiki · permanent = lainnya */
export type Kind = "transient" | "token" | "media" | "permanent" | "quota";

/** Klasifikasi galat Graph API → jenis + pesan Indonesia yang bisa dibaca tim. */
export function classify(status: number, e: GraphError | null): GraphFail {
  const code = e?.code ?? 0, sub = e?.error_subcode ?? 0, tag = `${code}${sub ? "/" + sub : ""}`, raw = e?.error_user_msg || e?.message || `HTTP ${status}`;
  if (code === 190 || sub === 463 || sub === 467 || sub === 460) return new GraphFail("token", tag, "Akses Instagram kedaluwarsa atau dicabut. Sambungkan ulang lewat Facebook Page.", e);
  if (code === 10 || (code >= 200 && code < 300)) return new GraphFail("token", tag, "Izin publikasi belum diberikan (instagram_content_publish / akses Page). Sambungkan ulang dan centang semua izin.", e);
  if (code === 9 || sub === 2207042) return new GraphFail("quota", tag, "Batas 100 unggahan API per 24 jam tercapai. Dicoba lagi otomatis.", e);
  if (code === 4 || code === 17 || code === 32 || code === 613 || code === 80002) return new GraphFail("transient", tag, "Instagram membatasi laju permintaan. Dicoba lagi otomatis.", e);
  if (sub === 2207003 || sub === 2207020 || sub === 2207027 || code === 9007) return new GraphFail("transient", tag, "Instagram belum selesai mengambil/memproses file. Dicoba lagi otomatis.", e);
  if (code === 36003 || sub === 2207009) return new GraphFail("media", tag, "Rasio gambar/video tidak didukung Instagram (feed 4:5 sampai 1,91:1, Reels/Story 9:16).", e);
  if (code === 36001 || sub === 2207004 || sub === 2207005) return new GraphFail("media", tag, "File gambar ditolak (harus JPEG ≤ 8 MB).", e);
  if (code === 352 || sub === 2207026 || sub === 2207023) return new GraphFail("media", tag, "Format video tidak didukung (pakai MP4 H.264 + AAC, Reels 3–90 detik).", e);
  if (sub === 2207010) return new GraphFail("media", tag, "Caption terlalu panjang atau hashtag/mention melebihi batas.", e);
  if (e?.is_transient || status >= 500 || code === 1 || code === 2) return new GraphFail("transient", tag, "Server Meta sedang gangguan. Dicoba lagi otomatis.", e);
  return new GraphFail("permanent", tag, `Ditolak Instagram: ${raw}`.slice(0, 300), e);
}

export function graphClient(token: string, f: Fetcher) {
  async function call<T>(path: string, params: Record<string, string>, method: "GET" | "POST" = "GET"): Promise<T> {
    const q = new URLSearchParams({ ...params, access_token: token });
    let r;
    try { r = method === "GET" ? await f(`${GRAPH(path)}?${q}`) : await f(GRAPH(path), { method: "POST", body: q }); }
    catch (e) { throw new GraphFail("transient", "network", "Koneksi ke Meta terputus. Dicoba lagi otomatis.", String(e)); }
    const j = (await r.json().catch(() => ({}))) as { error?: GraphError } & Record<string, unknown>;
    if (!r.ok || j.error) throw classify(r.status, j.error ?? null);
    return j as T;
  }
  return {
    call,
    quota: (ig: string) => call<{ data: { quota_usage: number; config?: { quota_total: number } }[] }>(`${ig}/content_publishing_limit`, { fields: "quota_usage,config" }),
    create: (ig: string, p: Record<string, string>) => call<{ id: string }>(`${ig}/media`, p, "POST"),
    status: (container: string) => call<{ status_code: string; status?: string; id: string }>(container, { fields: "status_code,status" }),
    publish: (ig: string, creation: string) => call<{ id: string }>(`${ig}/media_publish`, { creation_id: creation }, "POST"),
    media: (id: string) => call<{ id: string; permalink?: string; timestamp?: string }>(id, { fields: "id,permalink,timestamp" }),
    recent: (ig: string) => call<{ data: { id: string; caption?: string; permalink?: string; timestamp?: string }[] }>(`${ig}/media`, { fields: "id,caption,permalink,timestamp", limit: "5" }),
  };
}

export type PubMedia = { type: "image" | "video"; url: string; role?: string };
/** Parameter container per format. Carousel: anak dulu (is_carousel_item), lalu induk CAROUSEL. */
export function containerParams(format: string, m: PubMedia, caption: string, opts: { cover?: string; altText?: string } = {}): Record<string, string> {
  if (format === "story") return m.type === "video" ? { media_type: "STORIES", video_url: m.url } : { media_type: "STORIES", image_url: m.url };
  if (format === "reels" || format === "video" || m.type === "video")
    return { media_type: "REELS", video_url: m.url, caption, share_to_feed: "true", ...(opts.cover ? { cover_url: opts.cover } : {}) };
  return { image_url: m.url, caption, ...(opts.altText ? { alt_text: opts.altText } : {}) };
}
export const childParams = (m: PubMedia): Record<string, string> => m.type === "video" ? { media_type: "VIDEO", video_url: m.url, is_carousel_item: "true" } : { image_url: m.url, is_carousel_item: "true" };

/** Jeda retry untuk galat sementara: 2, 5, 15, 30, 60 menit (lalu dinyatakan gagal). */
export const RETRY_MIN = [2, 5, 15, 30, 60];
export const MAX_POLLS = 40;           // 40 × 30 dtk ≈ 20 menit menunggu video diproses Instagram

/** Caption final: hook + isi + CTA + hashtag (tanpa duplikat, maks 30). */
export function composeCaption(copy: { hook?: string; caption?: string; cta?: string; hashtags?: string[] } | null | undefined): string {
  if (!copy) return "";
  const body = [copy.hook, copy.caption, copy.cta].map((s) => (s ?? "").trim()).filter(Boolean);
  // hook sering sudah jadi kalimat pertama caption → jangan diulang
  if (body.length > 1 && body[1].toLowerCase().startsWith((body[0] ?? "").toLowerCase().slice(0, 40))) body.shift();
  const tags = [...new Set((copy.hashtags ?? []).map((h) => (h.startsWith("#") ? h : "#" + h).trim()).filter((h) => h.length > 1))].slice(0, 30);
  return [body.join("\n\n"), tags.join(" ")].filter(Boolean).join("\n\n").slice(0, 2200);
}
export function captionStats(c: string) {
  return { chars: c.length, tags: (c.match(/#[\p{L}\p{N}_]+/gu) ?? []).length, mentions: (c.match(/@[\w.]+/g) ?? []).length };
}
