import type { CreativeSpec } from "./style-resolver";
import type { Format } from "./strategy";
/**
 * AGENT COPYWRITER — per slot: hook, caption, CTA, hashtag, naskah video (Reels), teks desain (carousel/feed).
 * Few-shot 3–5 contoh tulisan klien/brand; aturan copy dari Creative Spec (tone, sapaan, klaim, kata yang dihindari).
 * Engine AI menulis; engine template (tanpa AI) hanya membuat kerangka yang WAJIB ditulis ulang manusia.
 * Setiap hasil dicek otomatis (lint) lalu masuk antrean review berstatus draft.
 */
export type SlotIn = { id: string; format: Format | "video" | "design"; pillar: string | null; theme: string | null; objective: string | null; date: string | null; title?: string | null; note?: string | null; previous?: SlotCopy | null };
export type Sample = { id: string; text: string; kind?: string; source?: string; featured?: boolean };
export type Scene = { t: string; visual: string; voiceover: string; on_screen: string };
export type SlotCopy = {
  hook: string; caption: string; cta: string; hashtags: string[];
  script: { duration_s: number; scenes: Scene[]; closing: string } | null;
  frames: { h: string; sub: string }[]; alt_text: string; notes: string;
  lint: { level: "error" | "warn"; msg: string }[]; engine: "ai" | "template" | "manual"; few_shot_ids: string[]; spec_version: number | null; status: "draft"; written_at: string;
};
const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

/** Pilih 3–5 contoh: yang ditandai dulu, lalu dari klien, IG, copy yang sudah disetujui. */
export function pickFewShot(samples: Sample[], n = 5): Sample[] {
  const rank = (x: Sample) => (x.featured ? 0 : 10) + ({ client: 0, instagram: 1, approved: 2, manual: 3 }[x.source ?? "manual"] ?? 4);
  return [...samples].filter((x) => x.text && x.text.length >= 20).sort((a, b) => rank(a) - rank(b)).slice(0, n);
}

export function copyPrompt(spec: CreativeSpec, slot: SlotIn, shots: Sample[]) {
  const L = spec.locked_brand, G = spec.signature_applied, isVideo = slot.format === "reels" || slot.format === "video";
  const system = `Kamu Copywriter senior di agensi Suspend-cy. Tulis dalam Bahasa Indonesia yang natural dan humanis, seperti orang sungguhan — bukan iklan generik, bukan gaya AI.
Ikuti Creative Spec. Klien menang untuk tone, sapaan, produk, dan klaim. JANGAN mengarang angka, harga, testimoni, atau klaim yang tidak ada di spec.
Tiru SUARA dari contoh tulisan klien (pilihan kata, panjang kalimat, sapaan), tetapi jangan menyalin kalimatnya. Kembalikan HANYA satu objek JSON.`;
  const prompt = [
    `## Brand: ${spec.client.name}`, `Tone: ${L.tone.summary} · sapaan "${L.tone.address || "Kak"}"`, L.tone.do.length ? `Lakukan: ${L.tone.do.join("; ")}` : "", L.tone.dont.length ? `Hindari: ${L.tone.dont.join("; ")}` : "",
    `Audiens: ${L.audience.primary}${L.audience.pains.length ? ` · masalah: ${L.audience.pains.join(", ")}` : ""}`,
    L.products.length ? `Produk: ${L.products.map((p) => `${p.name}${p.price ? ` (${p.price})` : ""}${p.hero ? " [andalan]" : ""}${p.note ? ` — ${p.note}` : ""}`).join("; ")}` : "Produk: (belum dicatat — jangan menyebut nama/harga produk spesifik)",
    `Klaim boleh: ${L.claims.allowed.join("; ") || "(tidak ada)"}`, `Klaim DILARANG: ${L.claims.forbidden.join("; ")}`, L.prohibitions.length ? `Larangan klien: ${L.prohibitions.join("; ")}` : "",
    `Kata kunci: ${L.keywords.join(", ") || "-"} · Hashtag brand: ${L.hashtags.join(" ") || "-"}`,
    `## Aturan copy Suspend-cy`, ...G.copy.principles.map((x) => `- ${x}`), `Jangan pakai kata/frasa: ${G.copy.avoid_words.join(" | ")}`, `Hindari pola: ${G.copy.avoid_patterns.join(" | ")}`,
    `Struktur caption: ${G.copy.caption_structure.join(" / ")}`,
    `Hook: ${G.video.hook.seconds}, maksimal 7 kata untuk teks di layar, maksimal 12 kata di baris pertama caption. Pola hook yang bisa dipilih: ${G.video.hook.patterns.map((p) => p.name).join(", ")}.`,
    shots.length ? `## Contoh tulisan klien/brand (few-shot — tiru suaranya, bukan isinya)\n${shots.map((x, i) => `[${i + 1}] ${x.text.slice(0, 600)}`).join("\n\n")}` : "## Contoh tulisan: belum ada — pakai tone di atas.",
    `## Slot`, `Format: ${slot.format} · Pilar: ${slot.pillar ?? "-"} · Tema minggu: ${slot.theme ?? "-"} · Tujuan: ${slot.objective ?? "-"}${slot.date ? ` · Tayang: ${slot.date}` : ""}`,
    slot.note ? `Catatan revisi dari reviewer (WAJIB diikuti): ${slot.note}` : "",
    slot.previous ? `Versi sebelumnya (perbaiki, jangan diulang): hook "${slot.previous.hook}"` : "",
    isVideo ? `Naskah video: durasi ≤ ${G.video.duration.max} (ideal ${G.video.duration.ideal}), hook 3–5 detik pertama, tempo ${G.video.pacing.shot}/shot, akhiri closing logo ${G.video.closing.duration}. Tulis per adegan dengan rentang detik.` : "",
    slot.format === "carousel" ? "Teks desain: 5–8 slide; slide 1 = hook, slide terakhir = CTA. Maks 12 kata per slide." : slot.format === "feed" || slot.format === "ads" ? "Teks desain: 1 judul (≤ 6 kata) + subjudul pendek." : "",
    `## Format jawaban\n{"hook":"","caption":"tanpa hashtag","cta":"satu ajakan","hashtags":["#…" maks 5],"script":${isVideo ? `{"duration_s":30,"scenes":[{"t":"0–3 dtk","visual":"","voiceover":"","on_screen":""}],"closing":""}` : "null"},"frames":[{"h":"","sub":""}],"alt_text":"deskripsi gambar untuk aksesibilitas","notes":"catatan untuk desainer/editor"}`
  ].filter(Boolean).join("\n");
  return { system, prompt };
}

/** Rapikan jawaban AI/editor ke bentuk baku. */
export function cleanCopy(raw: unknown, meta: { engine: SlotCopy["engine"]; few_shot_ids: string[]; spec_version: number | null }, spec: CreativeSpec, format: string): SlotCopy {
  const r = (raw ?? {}) as Record<string, unknown>, sc = r.script as Record<string, unknown> | null;
  const tags = (Array.isArray(r.hashtags) ? r.hashtags : String(r.hashtags ?? "").split(/\s+/)).map((h) => s(h, 40)).filter(Boolean).map((h) => (h.startsWith("#") ? h : "#" + h));
  const copy: SlotCopy = {
    hook: s(r.hook, 160), caption: s(r.caption, 2200), cta: s(r.cta, 200), hashtags: [...new Set(tags)].slice(0, 8),
    script: (format === "reels" || format === "video") && sc ? { duration_s: Math.max(5, Math.min(120, Number(sc.duration_s) || 30)), closing: s(sc.closing, 200),
      scenes: (Array.isArray(sc.scenes) ? sc.scenes : []).slice(0, 15).map((x) => ({ t: s((x as Scene).t, 20), visual: s((x as Scene).visual, 300), voiceover: s((x as Scene).voiceover, 300), on_screen: s((x as Scene).on_screen, 120) })) } : null,
    frames: (Array.isArray(r.frames) ? r.frames : []).slice(0, 10).map((f) => ({ h: s((f as { h: string }).h, 120), sub: s((f as { sub: string }).sub, 200) })),
    alt_text: s(r.alt_text, 300), notes: s(r.notes, 600), lint: [], engine: meta.engine, few_shot_ids: meta.few_shot_ids, spec_version: meta.spec_version, status: "draft", written_at: new Date().toISOString()
  };
  copy.lint = lintCopy(copy, spec, format);
  return copy;
}

/** Pemeriksaan otomatis terhadap aturan Creative Spec (dibaca reviewer di antrean). */
export function lintCopy(c: SlotCopy, spec: CreativeSpec, format: string): SlotCopy["lint"] {
  const out: SlotCopy["lint"] = [], all = [c.hook, c.caption, c.cta, ...(c.frames ?? []).flatMap((f) => [f.h, f.sub]), ...(c.script?.scenes ?? []).flatMap((x) => [x.voiceover, x.on_screen])].join("\n"), low = all.toLowerCase();
  const variants = (x: string) => x.replace(/\(.*?\)/g, "").split(/\s*\/\s*/).flatMap((v) => { const t = v.replace(/[…".,!?]/g, "").replace(/\s+/g, " ").trim().toLowerCase(), w = t.split(" ");
    return w.length >= 3 && w.slice(0, 2).join(" ").length >= 8 ? [t, w.slice(0, 2).join(" ")] : [t]; }).filter((v) => v.length >= 4);
  for (const w of spec.signature_applied.copy.avoid_words) { const v = variants(w).find((x) => low.includes(x)); if (v) out.push({ level: "warn", msg: `Frasa terdengar AI: "${v}"` }); }
  for (const cl of spec.locked_brand.claims.forbidden) { const hit = (cl.match(/"([^"]+)"/g) ?? []).flatMap((q) => q.replace(/"/g, "").toLowerCase().split("/")).map((k) => k.trim()).find((k) => k.length >= 4 && low.includes(k)); if (hit) out.push({ level: "error", msg: `Klaim dilarang ("${hit}"): ${cl}` }); }
  for (const p of spec.locked_brand.prohibitions) { const k = p.toLowerCase().replace(/^(jangan|tidak boleh|hindari)\s+(sebut|pakai|memakai|menyebut)?\s*/, "").trim(); if (k.length >= 5 && k.split(" ").length <= 3 && low.includes(k)) out.push({ level: "error", msg: `Melanggar larangan klien: ${p}` }); }
  const first = (c.caption.split("\n")[0] ?? "").trim();
  if (/\[TULIS ULANG\]|\[Poin \d\]/.test(all)) out.push({ level: "error", msg: "Masih draf template — tulis ulang bagian bertanda [ … ]" });
  if (!c.hook) out.push({ level: "error", msg: "Hook kosong" });
  if (c.hook.split(/\s+/).filter(Boolean).length > 12) out.push({ level: "warn", msg: "Hook lebih dari 12 kata" });
  if (first.split(/\s+/).filter(Boolean).length > 14) out.push({ level: "warn", msg: "Baris pertama caption terlalu panjang (> 12–14 kata)" });
  if (!c.cta) out.push({ level: "warn", msg: "CTA belum ada" });
  if (c.hashtags.length > 5) out.push({ level: "warn", msg: `Hashtag ${c.hashtags.length} (maks 5)` });
  const lines = c.caption.split("\n").filter((l) => l.trim()), emo = lines.filter((l) => /\p{Extended_Pictographic}/u.test(l)).length;
  if (lines.length >= 3 && emo === lines.length) out.push({ level: "warn", msg: "Emoji di setiap baris" });
  if ((all.match(/—/g) ?? []).length > 2) out.push({ level: "warn", msg: "Tanda pisah (—) berlebihan" });
  const addr = spec.locked_brand.tone.address.toLowerCase();
  if (addr === "kamu" && /\banda\b/i.test(all)) out.push({ level: "warn", msg: 'Sapaan tidak konsisten: brand memakai "kamu", ada "Anda"' });
  if (addr === "anda" && /\bkamu\b/i.test(all)) out.push({ level: "warn", msg: 'Sapaan tidak konsisten: brand memakai "Anda", ada "kamu"' });
  if ((format === "reels" || format === "video") && !c.script?.scenes.length) out.push({ level: "error", msg: "Naskah video belum ada" });
  if (c.script) { const max = parseDur(spec.signature_applied.video.duration.max); if (max && c.script.duration_s > max) out.push({ level: "error", msg: `Durasi ${c.script.duration_s} dtk melebihi maks ${spec.signature_applied.video.duration.max}` }); }
  if (/\b\d{2,}\s?(%|persen|rb|ribu|jt|juta)\b/i.test(all) && !spec.locked_brand.claims.allowed.some((a) => /\d/.test(a)) && !spec.locked_brand.products.some((p) => p.price)) out.push({ level: "warn", msg: "Ada angka/harga — pastikan berasal dari klien" });
  return out;
}
const parseDur = (x: string) => { const m = x.match(/(\d+):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : Number(x.match(/\d+/)?.[0] ?? 0); };

/** Engine template (tanpa AI): kerangka yang jujur ditandai, bukan copy final. */
export function templateCopy(spec: CreativeSpec, slot: SlotIn, shots: Sample[]): SlotCopy {
  const L = spec.locked_brand, you = L.tone.address || "Kak", prod = L.products.find((p) => p.hero) ?? L.products[0], pillar = slot.pillar ?? "konten";
  const pain = L.audience.pains[0], isVideo = slot.format === "reels" || slot.format === "video";
  const hook = pain ? `${pain}? Ini yang biasanya kami sarankan` : prod ? `Kenalan dulu sama ${prod.name}` : `Satu hal tentang ${pillar.toLowerCase()} dari ${spec.client.name}`;
  const caption = [hook + ".", "", `[TULIS ULANG] Ceritakan ${pillar.toLowerCase()}${slot.theme ? ` sesuai tema minggu ini: ${slot.theme}` : ""}. Pakai detail nyata dari brand${prod ? ` (mis. ${prod.name}${prod.price ? `, ${prod.price}` : ""})` : ""}, satu ide saja, sapaan "${you}".`].join("\n");
  const cta = /penjualan|konversi|kunjungan|aksi/i.test(slot.objective ?? "") ? `Chat admin untuk pesan, ${you === "Anda" ? "Anda" : you} bisa tanya dulu` : "Simpan dulu, siapa tahu butuh nanti";
  const max = parseDur(spec.signature_applied.video.duration.max) || 70, dur = Math.min(max, 30);
  const raw = {
    hook, caption, cta, hashtags: L.hashtags.slice(0, 4),
    script: isVideo ? { duration_s: dur, closing: "Closing logo brand 2 detik", scenes: [
      { t: "0–3 dtk", visual: "Frame pertama sudah bergerak, subjek/produk dekat", voiceover: hook, on_screen: hook.split(" ").slice(0, 7).join(" ") },
      { t: `3–${Math.round(dur * 0.45)} dtk`, visual: "B-roll proses/detail produk, potongan sesuai tempo spec", voiceover: "[TULIS ULANG] isi utama", on_screen: "" },
      { t: `${Math.round(dur * 0.45)}–${dur - 4} dtk`, visual: "Bukti/hasil nyata", voiceover: "[TULIS ULANG] bukti", on_screen: "" },
      { t: `${dur - 4}–${dur - 2} dtk`, visual: "CTA", voiceover: cta, on_screen: cta.split(" ").slice(0, 5).join(" ") }] } : null,
    frames: slot.format === "carousel" ? [{ h: hook, sub: "" }, { h: "[Poin 1]", sub: "" }, { h: "[Poin 2]", sub: "" }, { h: "[Poin 3]", sub: "" }, { h: cta, sub: "" }] : [{ h: hook.split(" ").slice(0, 6).join(" "), sub: "" }],
    alt_text: "", notes: "Draf TEMPLATE tanpa AI — wajib ditulis ulang sebelum dikirim ke klien."
  };
  return cleanCopy(raw, { engine: "template", few_shot_ids: shots.map((x) => x.id), spec_version: null }, spec, slot.format);
}
