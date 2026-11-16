import type { CreativeSpec } from "@/lib/agents/style-resolver";
/**
 * AGENT DESAIN (deterministik, tanpa biaya): Creative Spec + copy slot → SVG siap pratinjau/ekspor.
 * Warna, font, dan logo dari locked_brand (klien menang). Komposisi, grid, safe zone, hierarki, dan finishing dari signature_applied.
 * Foto = aset asli klien. Image model hanya untuk elemen pendukung (support) dan selalu ditandai — tidak dipakai di sini.
 * href gambar memakai "asset:<uuid>"; server menggantinya dengan URL bertanda tangan saat dibaca.
 */
export type DesignFormat = "feed" | "carousel" | "reels" | "story" | "ads";
export type DesignIn = {
  slotId: string; format: DesignFormat; frame: number; total: number; variant: number; pillar: string | null;
  copy: { hook?: string; cta?: string; frames?: { h: string; sub: string }[] } | null;
  handle: string | null; photo: { id: string } | null; logo: { id: string } | null; wordmark: string | null;
};
export type Check = { level: "error" | "warn"; msg: string };
export type DesignOut = { svg: string; width: number; height: number; template: string; composition: string | null; props: Record<string, unknown>; checks: Check[] };
export const TEMPLATES: Record<string, string> = { panggung: "Satu objek, satu panggung", balik: "Teks di balik subjek", editorial: "Editorial majalah", scrapbook: "Scrapbook beranotasi", promo: "Promo hierarki jelas", slide: "Isi carousel" };
const COMPO_KEY: [RegExp, string][] = [[/panggung/i, "panggung"], [/balik subjek/i, "balik"], [/editorial/i, "editorial"], [/scrapbook/i, "scrapbook"], [/promo/i, "promo"]];
export const FONT_PRESETS: Record<string, [string, string]> = { modern: ["Plus Jakarta Sans", "Inter"], classic: ["Playfair Display", "Lato"], playful: ["Fredoka", "Nunito"], bold: ["Archivo Black", "Archivo"] };
const NEUTRAL = { primary: "#1F2A44", secondary: "#C9B79C", accent: "#D9773B", light: "#F6F3EE", dark: "#1A1A1A" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
function rgb(h: string) { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map((c) => c + c).join("") : x.padEnd(6, "0"); return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255); }
function lum(h: string) { return rgb(h).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); }
export function contrast(a: string, b: string) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const inkOn = (bg: string, opts: string[]) => [...opts, "#111111", "#FFFFFF"].sort((p, q) => contrast(q, bg) - contrast(p, bg))[0];
/** pseudo-acak stabil per slot+varian → variasi kecil yang terasa buatan tangan, tapi bisa diulang */
function rnd(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
/** pecah teks per baris berdasarkan perkiraan lebar karakter */
function wrap(t: string, size: number, width: number, maxLines: number, cw = 0.54) {
  const per = Math.max(4, Math.floor(width / (size * cw))), words = t.trim().split(/\s+/).filter(Boolean), lines: string[] = []; let cur = "";
  for (const w of words) { if ((cur + " " + w).trim().length > per && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) lines.push(cur);
  const cut = lines.length > maxLines; const out = lines.slice(0, maxLines); if (cut) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  return { lines: out, cut };
}
function text(lines: string[], x: number, y: number, size: number, o: { fill: string; font: string; weight?: number; lh?: number; anchor?: string; ls?: number; italic?: boolean; upper?: boolean }) {
  const lh = size * (o.lh ?? 1.08);
  return `<text x="${x}" y="${y}" font-family="${esc(o.font)}" font-size="${size}" font-weight="${o.weight ?? 700}" fill="${o.fill}"${o.anchor ? ` text-anchor="${o.anchor}"` : ""}${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.italic ? ' font-style="italic"' : ""}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(o.upper ? l.toUpperCase() : l)}</tspan>`).join("")}</text>`;
}

export function pickTemplate(spec: CreativeSpec, d: Pick<DesignIn, "format" | "frame" | "pillar" | "variant" | "slotId">): { key: string; composition: string | null } {
  if (d.format === "carousel" && d.frame > 0) return { key: "slide", composition: null };
  const avail = spec.signature_applied.compositions.map((c) => ({ c: c.name, k: COMPO_KEY.find(([r]) => r.test(c.name))?.[1] })).filter((x) => x.k) as { c: string; k: string }[];
  // cover reels/story: teks harus muat di zona aman (atas 15%, bawah 35%) → hanya komposisi yang ringkas
  if (d.format === "reels" || d.format === "story") { const v = avail.filter((x) => x.k === "panggung" || x.k === "balik"); avail.length = 0; avail.push(...v); }
  if (!avail.length) avail.push({ c: TEMPLATES.panggung, k: "panggung" });
  const promo = /promo|penawaran|diskon|harga|jual/i.test(d.pillar ?? "") || d.format === "ads";
  if (promo) { const p = avail.find((x) => x.k === "promo"); if (p && d.variant % 2 === 0) return { key: p.k, composition: p.c }; }
  if (d.format === "carousel") { const e = avail.find((x) => x.k === "editorial"); if (e && d.variant === 0) return { key: e.k, composition: e.c }; }
  const seed = [...d.slotId].reduce((a, c) => a + c.charCodeAt(0), 0), pick = avail[(seed + d.variant) % avail.length];
  return { key: pick.k, composition: pick.c };
}

export function renderDesign(spec: CreativeSpec, d: DesignIn): DesignOut {
  const L = spec.locked_brand, checks: Check[] = [], r = rnd(d.slotId + ":" + d.variant + ":" + d.frame);
  const pal = { ...NEUTRAL, ...(L.palette ?? {}) } as Record<string, string>;
  if (!L.palette || !Object.keys(L.palette).length) checks.push({ level: "warn", msg: "Palet klien belum ada — memakai palet netral sementara. Lengkapi brand kit." });
  const fp = FONT_PRESETS[L.fonts.preset ?? ""] ?? null;
  const H = L.fonts.heading || fp?.[0] || "Plus Jakarta Sans", B = L.fonts.body || fp?.[1] || "Inter";
  if (L.fonts.preset === "custom") checks.push({ level: "warn", msg: `Font klien "${H}" dipakai apa adanya. Pastikan tersedia saat ekspor (atau unggah file font).` });
  const vertical = d.format === "reels" || d.format === "story", W = 1080, Hh = vertical ? 1920 : 1350;
  const { key, composition } = pickTemplate(spec, d);
  const fr = d.copy?.frames?.[d.frame];
  let hook = (d.frame === 0 ? d.copy?.hook || fr?.h : fr?.h) || "";
  const sub = (d.frame === 0 ? fr?.sub : fr?.sub) || (d.frame === 0 ? d.pillar ?? "" : "");
  if (!hook) { hook = d.pillar ?? spec.client.name; checks.push({ level: "error", msg: "Belum ada hook/judul dari copy — desain memakai nama pilar. Tulis copy dulu." }); }
  if (/\[TULIS ULANG\]|\{\{/.test(hook + sub)) checks.push({ level: "error", msg: "Teks masih dari template copy ([TULIS ULANG]) — jangan dipakai untuk pitching." });
  const words = hook.split(/\s+/).filter(Boolean).length;
  if (d.frame === 0 && words > 7) checks.push({ level: "warn", msg: `Teks utama ${words} kata — House Style: maks 7 kata di layar. Pertimbangkan versi lebih pendek.` });
  if (!d.photo) checks.push({ level: "warn", msg: "Belum ada foto asli klien — area foto ditandai. Ganti dengan foto produk/tempat sebelum tayang." });
  if (!d.logo && !(d.wordmark || L.logo.wordmark)) checks.push({ level: "error", msg: "Logo belum ada — setiap desain wajib membawa identitas brand." });

  // warna latar & tinta per template (selalu dari palet klien)
  const bgOf: Record<string, string> = { panggung: pal.light, balik: pal.dark, editorial: pal.light, scrapbook: "#F4EFE6", promo: pal.primary, slide: pal.light };
  const bg = bgOf[key] ?? pal.light, ink = inkOn(bg, [pal.dark, pal.light, pal.primary]), acc = contrast(pal.accent, bg) >= 3 ? pal.accent : inkOn(bg, [pal.primary, pal.accent]);
  if (contrast(ink, bg) < 4.5) checks.push({ level: "error", msg: "Kontras teks dan latar di bawah 4,5:1. Ganti warna latar." });
  const M = 64, safeTop = vertical ? Math.round(Hh * 0.15) : M + 6, safeBot = vertical ? Math.round(Hh * 0.35) : M + 6;
  const tilt = (r() * 2 - 1) * 1.4, nudge = Math.round((r() * 2 - 1) * 10);
  const word = d.wordmark || L.logo.wordmark || spec.client.name;
  const logoEl = (x: number, y: number, w: number, fill: string, anchor = "end") => d.logo
    ? `<image href="asset:${d.logo.id}" x="${anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x}" y="${y - w / 2}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid meet"/>`
    : text([word], x, y + 12, Math.min(40, (w * 1.6) / Math.max(4, word.length) * 1.4), { fill, font: H, weight: 800, anchor, ls: 1 });
  const photo = (x: number, y: number, w: number, h: number, clip: string, label = "FOTO ASLI KLIEN") => d.photo
    ? `<clipPath id="${clip}">${clip.startsWith("arch") ? `<path d="M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${clip.startsWith("r") ? 28 : 0}"/>`}</clipPath><image href="asset:${d.photo.id}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})" filter="url(#grade)"/>`
    : `<g>${clip.startsWith("arch") ? `<path d="M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z" fill="${pal.secondary}" opacity=".55"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${clip.startsWith("r") ? 28 : 0}" fill="${pal.secondary}" opacity=".55"/>`}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" font-family="${esc(B)}" font-size="26" font-weight="600" fill="${inkOn(pal.secondary, [pal.dark, pal.light])}" letter-spacing="3" opacity=".8">${label}</text></g>`;
  const handle = d.handle ? "@" + d.handle.replace(/^@/, "") : "";
  const grading = spec.signature_applied.finishing.grading_preset;
  const warm = /warm|lifestyle/i.test(grading) ? 0.04 : /sejuk|cool/i.test(grading) ? -0.03 : 0;
  let body = "";

  if (key === "panggung") {
    const pw = vertical ? 520 : 600, ph = vertical ? 600 : 760, px = (W - pw) / 2 + nudge, py = vertical ? safeTop + 60 : 150;
    const hs = vertical ? 76 : 80, hw = wrap(hook, hs, W - 2 * M - 40, 2, 0.55);
    body = `<ellipse cx="${W / 2 + nudge}" cy="${py + ph + 8}" rx="${pw * 0.46}" ry="18" fill="#000" opacity=".10"/>${photo(px, py, pw, ph, "arch-a")}
      ${text([(d.pillar ?? "").toUpperCase()].filter(Boolean), M, safeTop + 30, 24, { fill: acc, font: B, weight: 700, ls: 4 })}
      ${text(hw.lines, M, py + ph + (vertical ? 100 : 120), hs, { fill: ink, font: H, weight: 800 })}
      ${sub ? text(wrap(sub, 32, W - 2 * M, 2).lines, M, py + ph + (vertical ? 100 : 120) + hw.lines.length * hs * 1.08 + 18, 32, { fill: ink, font: B, weight: 500, lh: 1.3 }) : ""}`;
  } else if (key === "balik") {
    const hs = vertical ? 112 : 132, hw = wrap(hook.toUpperCase(), hs, W - 2 * M, 3, 0.6), ty = safeTop + hs;
    const py = ty + hs * 0.95 * (hw.lines.length - 1) + hs * 0.12; // teks utuh terbaca; masking "di balik subjek" diselesaikan desainer dari foto cutout
    body = `${text(hw.lines, W / 2, ty, hs, { fill: pal.light === bg ? ink : inkOn(bg, [pal.light, pal.accent]), font: H, weight: 900, anchor: "middle", lh: 0.95 })}
      ${photo(M + 40, py, W - 2 * M - 80, Hh - py - safeBot - 30, "r-b")}
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}" stop-opacity=".85"/></linearGradient>
      <rect x="0" y="${Hh - safeBot - 220}" width="${W}" height="250" fill="url(#fade)"/>
      ${sub ? text(wrap(sub, 34, W - 2 * M, 2).lines, M, Hh - safeBot - 70, 34, { fill: inkOn(bg, [pal.light]), font: B, weight: 600 }) : ""}`;
    checks.push({ level: "warn", msg: "Efek teks di balik subjek butuh foto cutout (masking) — desainer menyelesaikan masking di file final." });
  } else if (key === "editorial") {
    const pw = Math.round(W * 0.56), hs = 70, colX = pw + 48, colW = W - colX - M, hw = wrap(hook, hs, colW, 5, 0.52);
    body = `${photo(0, 0, pw, Hh, "e-p")}
      ${text([(d.pillar ?? spec.client.name).toUpperCase()], colX, safeTop + 40, 22, { fill: acc, font: B, weight: 700, ls: 4 })}
      <line x1="${colX}" y1="${safeTop + 64}" x2="${colX + 80}" y2="${safeTop + 64}" stroke="${acc}" stroke-width="3"/>
      ${text(hw.lines, colX, safeTop + 180, hs, { fill: ink, font: H, weight: 700, lh: 1.05 })}
      ${sub ? text(wrap(sub, 28, colW, 5).lines, colX, safeTop + 180 + hw.lines.length * hs * 1.05 + 30, 28, { fill: ink, font: B, weight: 400, lh: 1.4 }) : ""}
      ${d.total > 1 ? text([`01 / ${String(d.total).padStart(2, "0")}`], colX, Hh - safeBot - 70, 22, { fill: ink, font: B, weight: 600, ls: 2 }) : ""}`;
  } else if (key === "scrapbook") {
    const pw = 700, ph = vertical ? 860 : 640, px = (W - pw) / 2 + nudge, py = vertical ? 520 : 300, hs = vertical ? 84 : 72, hw = wrap(hook, hs, W - 2 * M, 2, 0.55);
    body = `${text(hw.lines, M, safeTop + hs, hs, { fill: ink, font: H, weight: 800 })}
      <g transform="rotate(${(tilt * 1.6).toFixed(2)} ${px + pw / 2} ${py + ph / 2})"><rect x="${px - 22}" y="${py - 22}" width="${pw + 44}" height="${ph + 110}" fill="#fff" filter="url(#shadow)"/>${photo(px, py, pw, ph, "s-p")}
        ${sub ? text(wrap(sub, 30, pw, 1).lines, px, py + ph + 60, 30, { fill: "#2B2B2B", font: B, weight: 500, italic: true }) : ""}</g>
      <rect x="${px + pw / 2 - 90}" y="${py - 46}" width="180" height="44" fill="${pal.accent}" opacity=".55" transform="rotate(${(-3 + tilt).toFixed(2)} ${px + pw / 2} ${py - 24})"/>
      <path d="M${W - M - 40} ${py + 40} q -60 -10 -110 50" fill="none" stroke="${acc}" stroke-width="4" stroke-linecap="round"/><path d="M${W - M - 160} ${py + 76} l 18 -4 l -6 18" fill="none" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (key === "promo") {
    const ph = vertical ? 820 : 620, hs = vertical ? 96 : 84, hw = wrap(hook, hs, W - 2 * M, 2, 0.56), ty = safeTop + ph + 40 + hs, cta = d.copy?.cta || "Pesan sekarang";
    const btnInk = inkOn(pal.accent, [pal.dark, pal.light]);
    body = `${photo(M, safeTop, W - 2 * M, ph, "r-p")}
      <rect x="${M + 24}" y="${safeTop + 24}" rx="22" width="${Math.min(560, 48 + (d.pillar ?? "Promo").length * 19)}" height="44" fill="${pal.accent}"/>${text([(d.pillar ?? "Promo").toUpperCase()], M + 46, safeTop + 54, 20, { fill: btnInk, font: B, weight: 800, ls: 2 })}
      ${text(hw.lines, M, ty, hs, { fill: ink, font: H, weight: 900 })}
      ${sub ? text(wrap(sub, 32, W - 2 * M, 2).lines, M, ty + hw.lines.length * hs * 1.08 + 10, 32, { fill: ink, font: B, weight: 500 }) : ""}
      <rect x="${M}" y="${Hh - safeBot - 96}" width="${W - 2 * M - 220}" height="80" rx="40" fill="${pal.accent}"/>${text(wrap(cta, 30, W - 2 * M - 280, 1).lines, M + 36, Hh - safeBot - 46, 30, { fill: btnInk, font: B, weight: 800 })}`;
  } else {
    // slide isi carousel: margin, posisi judul, dan nomor halaman sama di semua slide
    const last = d.frame === d.total - 1, hs = 64, hw = wrap(hook, hs, W - 2 * M, 3, 0.52);
    body = `${text([String(d.frame + 1).padStart(2, "0")], M, safeTop + 120, 140, { fill: acc, font: H, weight: 800 })}
      ${text(hw.lines, M, safeTop + 300, hs, { fill: ink, font: H, weight: 700 })}
      ${sub ? text(wrap(sub, 34, W - 2 * M, 7).lines, M, safeTop + 300 + hw.lines.length * hs * 1.08 + 40, 34, { fill: ink, font: B, weight: 400, lh: 1.45 }) : ""}
      ${last && d.copy?.cta ? `<rect x="${M}" y="${Hh - safeBot - 230}" width="${W - 2 * M}" height="96" rx="48" fill="${pal.primary}"/>${text(wrap(d.copy.cta, 32, W - 2 * M - 80, 1).lines, W / 2, Hh - safeBot - 170, 32, { fill: inkOn(pal.primary, [pal.light, pal.dark]), font: B, weight: 700, anchor: "middle" })}` : ""}
      <g>${Array.from({ length: d.total }, (_, i) => `<rect x="${W / 2 - d.total * 14 + i * 28}" y="${Hh - safeBot - 90}" width="${i === d.frame ? 22 : 10}" height="10" rx="5" fill="${i === d.frame ? acc : ink}" opacity="${i === d.frame ? 1 : 0.25}"/>`).join("")}</g>`;
    if (wrap(sub, 34, W - 2 * M, 7).cut) checks.push({ level: "warn", msg: "Isi slide terlalu panjang — dipotong. House Style: maks 25 kata per slide." });
  }
  // identitas: logo + akun di zona aman bawah (kontak hanya untuk ads/promo)
  const idY = Hh - (vertical ? safeBot - 40 : M) - 4, idInk = key === "editorial" ? ink : inkOn(bg, [pal.dark, pal.light, pal.primary]);
  const ident = key === "editorial" ? `${logoEl(W - M, idY - 30, 96, idInk)}` :
    `${handle ? text([handle], M, idY, 24, { fill: idInk, font: B, weight: 600 }) : ""}${logoEl(W - M, idY - 26, 96, idInk)}`;
  const reelsGuide = vertical ? `<!-- safe zone: atas ${safeTop}px, bawah ${safeBot}px; grid profil memotong ke tengah 3:4 -->` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(hook)}">
<defs><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${Math.floor(r() * 99)}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .07"/></feComponentTransfer></filter>
<filter id="grade"><feColorMatrix type="matrix" values="${1 + warm} 0 0 0 0  0 1 0 0 0  0 0 ${1 - warm} 0 0  0 0 0 1 0"/></filter>
<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-opacity=".18"/></filter>
<style>@import url('https://fonts.googleapis.com/css2?family=${encodeURIComponent(H)}:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,500&amp;family=${encodeURIComponent(B)}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500&amp;display=swap');</style></defs>${reelsGuide}
<rect width="${W}" height="${Hh}" fill="${bg}"/>${body}${ident}<rect width="${W}" height="${Hh}" filter="url(#grain)" pointer-events="none"/></svg>`;
  // id unik per desain: banyak SVG inline di satu halaman (feed mockup) tidak boleh saling memakai clip/filter
  let hsh = 0; for (const c of d.slotId + d.frame + d.variant) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
  const u = "d" + hsh.toString(36);
  const svgU = svg.replace(/id="([\w-]+)"/g, `id="${u}-$1"`).replace(/url\(#([\w-]+)\)/g, `url(#${u}-$1)`);
  return { svg: svgU, width: W, height: Hh, template: key, composition, props: { hook, sub, bg, ink, accent: acc, fonts: [H, B], grading, photo: d.photo?.id ?? null, logo: d.logo?.id ?? null, handle, tilt: Number(tilt.toFixed(2)) }, checks };
}

/** Frame yang dirender per format: carousel = semua slide copy (maks 10), lainnya 1 (reels/story = cover). */
export const framesFor = (format: string, copy: DesignIn["copy"]) => (format === "carousel" ? Math.max(1, Math.min(10, copy?.frames?.length ?? 1)) : 1);
