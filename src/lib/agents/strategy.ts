import type { CreativeSpec } from "./style-resolver";
import type { Line } from "./brand-profile";
/**
 * AGENT STRATEGI (engine aturan, deterministik): Creative Spec + kuota paket → rencana bulanan.
 * Keluaran: pilar & porsi, frekuensi per format, hari & jam posting, tema per minggu, dan slot kalender sesuai kuota.
 * Engine AI (opsional) hanya memperhalus tema mingguan; struktur & jumlah slot tetap dari aturan ini.
 */
export type Format = "feed" | "carousel" | "reels" | "story" | "ads";
export type Quota = Partial<Record<Format, number>>;
export type StrategySlot = { publish_at: string; date: string; time: string; format: Format; pillar: string; theme: string; objective: string; week: number; title: string };
export type StrategyPlan = {
  period: string; quota: Quota; total: number;
  pillars: { name: string; goal: string; share: number; count: number }[];
  frequency: { format: Format; per_month: number; per_week: string }[];
  posting: { days: string[]; times: string[]; note: string };
  weeks: { week: number; start: string; end: string; focus_pillar: string; theme: string; moment: string | null }[];
  rationale: string[];
  slots: StrategySlot[];
};
export const FORMAT_LABEL: Record<Format, string> = { feed: "Foto tunggal", carousel: "Carousel", reels: "Reels", story: "Story", ads: "Ads" };
const DOW = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAYS: Record<Line, number[]> = { fnb: [4, 5, 6, 0, 2], retail: [1, 3, 5, 6, 2], academic: [1, 2, 3, 4, 5], fashion_beauty: [2, 4, 6, 0, 3], decor: [3, 5, 0, 2, 6], umum: [1, 3, 5, 2, 4] };
const TIMES: Record<Line, string[]> = { fnb: ["11:00", "17:00"], retail: ["12:00", "19:00"], academic: ["12:00", "19:00"], fashion_beauty: ["19:00", "12:00"], decor: ["19:30", "12:00"], umum: ["12:00", "19:00"] };
/** Momen bertanggal tetap (Indonesia). Hari besar berbasis kalender lunar sengaja tidak ditebak — cek kalender libur resmi. */
const MOMENTS: Record<number, [number, string][]> = {
  1: [[1, "Tahun Baru"]], 2: [[14, "Valentine"]], 3: [[3, "Promo 3.3"], [8, "Hari Perempuan Internasional"]], 4: [[4, "Promo 4.4"], [21, "Hari Kartini"]],
  5: [[2, "Hari Pendidikan Nasional"], [5, "Promo 5.5"]], 6: [[1, "Hari Lahir Pancasila"], [6, "Promo 6.6"]], 7: [[7, "Promo 7.7"], [23, "Hari Anak Nasional"]],
  8: [[8, "Promo 8.8"], [17, "HUT RI"]], 9: [[9, "Promo 9.9"], [27, "Hari Pariwisata Dunia"]], 10: [[2, "Hari Batik Nasional"], [10, "Promo 10.10"], [28, "Sumpah Pemuda"]],
  11: [[10, "Hari Pahlawan"], [11, "Promo 11.11"], [25, "Hari Guru Nasional"]], 12: [[12, "Harbolnas 12.12"], [22, "Hari Ibu"], [25, "Natal"], [31, "Malam Tahun Baru"]]
};
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Tanggal hari ini (WIB), YYYY-MM-DD — dipakai sebagai batas awal slot bulan berjalan. */
export const todayWIB = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export function sharesFor(n: number): number[] { return n <= 1 ? [100] : n === 2 ? [60, 40] : n === 3 ? [40, 30, 30] : n === 4 ? [30, 30, 20, 20] : n === 5 ? [25, 20, 20, 20, 15] : Array.from({ length: n }, () => Math.floor(100 / n)); }
/** Pembagian jumlah berdasarkan porsi (largest remainder). */
function apportion(total: number, shares: number[]) {
  const raw = shares.map((s) => (total * s) / 100), base = raw.map(Math.floor); let left = total - base.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { base[i]++; left--; } });
  return base;
}

export function planStrategy(spec: CreativeSpec, quota: Quota, period: string, opts: { shares?: number[]; themes?: string[]; from?: string } = {}): StrategyPlan {
  const [y, m] = period.split("-").map(Number), line = spec.client.line, L = spec.locked_brand;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pillarsSrc = L.pillars.length ? L.pillars : [{ name: "Produk & layanan", goal: "Penjualan", example: "" }, { name: "Edukasi", goal: "Kepercayaan", example: "" }, { name: "Di balik layar", goal: "Kedekatan", example: "" }];
  const shares = opts.shares && opts.shares.length === pillarsSrc.length ? opts.shares : sharesFor(pillarsSrc.length);
  const fmts = (["reels", "carousel", "feed", "ads", "story"] as Format[]).filter((f) => (quota[f] ?? 0) > 0);
  const posts = fmts.filter((f) => f !== "story").reduce((a, f) => a + (quota[f] ?? 0), 0), stories = quota.story ?? 0;
  // minggu (Senin–Minggu) di bulan ini
  const weeks: StrategyPlan["weeks"] = []; let d = 1;
  while (d <= last) { const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(), len = Math.min(dow === 0 ? 1 : 8 - dow, last - d + 1); weeks.push({ week: weeks.length + 1, start: iso(y, m, d), end: iso(y, m, d + len - 1), focus_pillar: "", theme: "", moment: null }); d += len; }
  if (weeks.length > 1 && (Date.parse(weeks[0].end) - Date.parse(weeks[0].start)) / 864e5 < 2) { weeks[1].start = weeks[0].start; weeks.shift(); weeks.forEach((w, i) => (w.week = i + 1)); }
  if (weeks.length > 1) { const lw = weeks[weeks.length - 1]; if ((Date.parse(lw.end) - Date.parse(lw.start)) / 864e5 < 2) { weeks[weeks.length - 2].end = lw.end; weeks.pop(); } }
  const moments = (MOMENTS[m] ?? []).filter(([dd]) => dd <= last);
  weeks.forEach((w, i) => {
    const p = pillarsSrc[i % pillarsSrc.length], mo = moments.find(([dd]) => iso(y, m, dd) >= w.start && iso(y, m, dd) <= w.end);
    w.focus_pillar = p.name; w.moment = mo ? `${mo[1]} (${mo[0]} ${["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][m]})` : null;
    w.theme = opts.themes?.[i] || `${p.name}${p.example ? `: ${p.example}` : ""}${w.moment ? ` · kaitkan dengan ${w.moment.split(" (")[0]} bila relevan` : ""}`;
  });
  // tanggal kandidat (hari posting lini), diurutkan merata
  const days = DAYS[line], times = TIMES[line];
  // bulan berjalan: slot tidak dijadwalkan ke tanggal yang sudah lewat
  const first = opts.from && opts.from.slice(0, 7) === period ? Math.min(last, Math.max(1, Number(opts.from.slice(8, 10)))) : 1;
  const all = Array.from({ length: last - first + 1 }, (_, i) => iso(y, m, first + i));
  const cand: string[] = []; for (let dd = first; dd <= last; dd++) if (days.slice(0, Math.min(days.length, Math.max(2, Math.ceil(posts / weeks.length)))).includes(new Date(Date.UTC(y, m - 1, dd)).getUTCDay())) cand.push(iso(y, m, dd));
  const pickDates = (n: number, pool: string[]) => { if (!n) return [] as string[]; if (!pool.length) pool = all; return Array.from({ length: n }, (_, i) => pool[Math.min(pool.length - 1, Math.floor(((i + 0.5) * pool.length) / n))]); };
  const postDates = pickDates(posts, cand.length >= posts ? cand : all);
  // urutan format diselang-seling (reels tidak berurutan bila bisa)
  const bag: Format[] = []; const cnt = Object.fromEntries(fmts.filter((f) => f !== "story").map((f) => [f, quota[f] ?? 0])) as Record<Format, number>;
  while (bag.length < posts) { for (const f of (["reels", "carousel", "feed", "ads"] as Format[])) if ((cnt[f] ?? 0) > 0 && bag.length < posts) { if (bag[bag.length - 1] === f && Object.values(cnt).some((v, k) => v > 0 && Object.keys(cnt)[k] !== f)) continue; bag.push(f); cnt[f]--; } if (Object.values(cnt).every((v) => !v)) break; }
  const pillarCounts = apportion(posts, shares); const pillarSeq: number[] = [];
  const pc = [...pillarCounts]; for (let i = 0; i < posts; i++) { let best = -1; for (let k = 0; k < pc.length; k++) if (pc[k] > 0 && (best < 0 || pc[k] > pc[best]) && pillarSeq[pillarSeq.length - 1] !== k) best = k; if (best < 0) best = pc.findIndex((x) => x > 0); pillarSeq.push(best); pc[best]--; }
  const weekOf = (date: string) => weeks.find((w) => date >= w.start && date <= w.end) ?? weeks[weeks.length - 1];
  const slots: StrategySlot[] = bag.map((f, i) => {
    const date = postDates[i], w = weekOf(date), p = pillarsSrc[pillarSeq[i]] ?? pillarsSrc[0], time = times[i % times.length];
    return { date, time, publish_at: `${date}T${time}:00+07:00`, format: f, pillar: p.name, theme: w.theme, objective: p.goal || "Keterlibatan", week: w.week, title: `${FORMAT_LABEL[f]} · ${p.name}` };
  });
  // story: tersebar, jam pagi
  const storyDates = pickDates(stories, all);
  storyDates.forEach((date, i) => { const w = weekOf(date), p = pillarsSrc[i % pillarsSrc.length]; slots.push({ date, time: "08:00", publish_at: `${date}T08:00:00+07:00`, format: "story", pillar: p.name, theme: w.theme, objective: "Kedekatan & interaksi (polling/pertanyaan)", week: w.week, title: `Story · ${p.name}` }); });
  slots.sort((a, b) => (a.publish_at < b.publish_at ? -1 : 1));
  const perWeek = (n: number) => { const x = n / weeks.length; return x >= 1 ? `${Math.round(x * 10) / 10}×/minggu` : `${n}× sebulan`; };
  return {
    period, quota, total: slots.length,
    pillars: pillarsSrc.map((p, i) => ({ name: p.name, goal: p.goal, share: shares[i], count: pillarCounts[i] })),
    frequency: fmts.map((f) => ({ format: f, per_month: quota[f] ?? 0, per_week: perWeek(quota[f] ?? 0) })),
    posting: { days: days.slice(0, Math.max(2, Math.ceil(posts / weeks.length))).map((x) => DOW[x]), times, note: "Jam awal untuk lini ini. Setelah 4 minggu, ganti dengan jam terbaik dari Insights akun." },
    weeks,
    rationale: [
      `Kuota paket: ${fmts.map((f) => `${quota[f]} ${FORMAT_LABEL[f].toLowerCase()}`).join(", ")} per bulan.`,
      `Porsi pilar ${pillarsSrc.map((p, i) => `${p.name} ${shares[i]}%`).join(", ")} — konten jualan tetap minoritas supaya feed tidak terasa iklan.`,
      `Format diselang-seling; tempo video ${spec.signature_applied.video.pacing.shot}/shot, durasi maks ${spec.signature_applied.video.duration.max} (dari Creative Spec${spec.meta.house_style_version ? ` · House Style v${spec.meta.house_style_version}` : ""}).`,
      moments.length ? `Momen bulan ini: ${moments.map(([dd, n]) => `${n} (${dd})`).join(", ")}. Hari besar berbasis kalender lunar dicek manual.` : "Tidak ada momen bertanggal tetap; cek kalender libur resmi."
    ],
    slots
  };
}
