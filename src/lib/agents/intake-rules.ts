import { emptyProfile, LINE_OF, LINE_TEMPLATE, BASE_FORBIDDEN, type BrandProfile, type Line } from "./brand-profile";
/** Engine aturan Intake (murni, tanpa server/AI) — dipakai aplikasi & prototipe. */
export type Inputs = {
  client: { id: string; name: string; business_type: string | null; instagram: string | null; intake_path: string | null };
  form: Record<string, unknown> | null;
  kit: { palette?: Record<string, string>; grading?: { preset?: string }; typography?: { preset?: string }; voice?: string | null; wordmark?: string | null } | null;
  services: string[];
  refs: { label: string | null; url: string | null }[];
  screenshots: { id: string; url: string }[];
  ig: { source: string; profile: Record<string, unknown>; media: { caption?: string; media_type?: string; timestamp?: string; like_count?: number; comments_count?: number }[]; fetched_at: string } | null;
};
const STOP = new Set("yang dan di ke dari untuk dengan ini itu kami kamu kita aku saya ada juga sudah akan bisa lagi atau tapi karena jadi pada dalam the and for you with our your this that are is a to of in on at it be we me my so just yuk aja nya pun buat cek".split(" "));
/** ENGINE RULES — tanpa AI, gratis, deterministik. */
export function rulesProfile(i: Inputs): { profile: BrandProfile; needs: string[] } {
  const p = emptyProfile(), needs: string[] = [], f = (i.form ?? {}) as Record<string, string>;
  const biz = i.client.business_type ?? f.business_type ?? "", line: Line = LINE_OF[biz] ?? "umum", tpl = LINE_TEMPLATE[line];
  p.brand = { name: i.client.name, business_type: biz, line, one_liner: f.brief ? String(f.brief).slice(0, 300) : "" };
  if (!p.brand.one_liner) needs.push("brand.one_liner");
  const voice = (i.kit?.voice ?? "").trim();
  p.tone.summary = voice || "Ramah, jelas, dan dekat — belum ada arahan dari klien.";
  if (!voice) needs.push("tone.summary");
  const lv = voice.toLowerCase();
  p.tone.address = /\banda\b/.test(lv) ? "Anda" : /\bkak\b/.test(lv) ? "Kak" : /\bkamu\b|\bkalian\b/.test(lv) ? "kamu" : line === "academic" ? "kamu" : "Kak";
  if (/emoji/.test(lv) && /(tidak|jangan|tanpa|sedikit)/.test(lv)) p.tone.dont.push("Emoji berlebihan");
  p.audience = { primary: tpl.audience, secondary: "", pains: tpl.pains, motivations: tpl.motivations }; needs.push("audience.primary");
  p.pillars = tpl.pillars.map(([name, goal, example]) => ({ name, goal, example }));
  p.claims_forbidden = [...tpl.forbidden, ...BASE_FORBIDDEN];
  needs.push("products", "competitors", "claims_allowed");
  // Instagram (Graph API / manual)
  if (i.ig) {
    const media = i.ig.media ?? [], prof = i.ig.profile ?? {};
    p.instagram.username = String(prof.username ?? i.client.instagram ?? "").replace(/^@/, "");
    p.instagram.followers = prof.followers_count != null ? Number(prof.followers_count) : null;
    const ts = media.map((m) => Date.parse(m.timestamp ?? "")).filter((x) => !isNaN(x)).sort();
    if (ts.length >= 2) p.instagram.posts_per_week = Math.round((ts.length / Math.max(1, (ts[ts.length - 1] - ts[0]) / 6048e5)) * 10) / 10;
    const fm: Record<string, number> = {}; media.forEach((m) => { const k = m.media_type === "CAROUSEL_ALBUM" ? "carousel" : m.media_type === "VIDEO" ? "video/reels" : "foto"; fm[k] = (fm[k] ?? 0) + 1; });
    p.instagram.top_formats = Object.entries(fm).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`);
    const caps = media.map((m) => m.caption ?? "").join(" ");
    const tags: Record<string, number> = {}; (caps.match(/#[\p{L}\p{N}_]+/gu) ?? []).forEach((h) => { const k = h.toLowerCase(); tags[k] = (tags[k] ?? 0) + 1; });
    p.hashtags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
    const words: Record<string, number> = {}; caps.toLowerCase().replace(/#[\p{L}\p{N}_]+|https?:\S+|@\S+/gu, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !STOP.has(w)).forEach((w) => { words[w] = (words[w] ?? 0) + 1; });
    p.keywords = Object.entries(words).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => k);
    const eng = media.filter((m) => m.like_count != null).sort((a, b) => (b.like_count ?? 0) + (b.comments_count ?? 0) - (a.like_count ?? 0) - (a.comments_count ?? 0))[0];
    p.instagram.summary = `${media.length} postingan dianalisis${p.instagram.posts_per_week ? `, ±${p.instagram.posts_per_week}/minggu` : ""}${eng?.caption ? `. Postingan paling ramai: "${eng.caption.slice(0, 80)}…"` : ""}.`;
  } else if (i.client.instagram) { p.instagram.username = i.client.instagram.replace(/^@/, ""); p.instagram.summary = "Instagram belum tersambung; minta klien menyambungkan atau mengunggah screenshot."; }
  if (i.screenshots.length && !i.ig) p.instagram.summary = `${i.screenshots.length} screenshot media sosial menunggu dibaca (aktifkan AI atau isi manual).`;
  return { profile: p, needs: [...new Set(needs)] };
}

