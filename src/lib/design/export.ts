/** Ekspor desain di browser: SVG mandiri (font & gambar disematkan) → unduh SVG / PNG. Tanpa server, tanpa biaya. */
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
async function inline(url: string) { try { const r = await fetch(url, { mode: "cors" }); if (!r.ok) return null; return await toDataUrl(await r.blob()); } catch { return null; } }

export async function selfContained(svg: string): Promise<string> {
  let out = svg;
  // gambar (URL bertanda tangan) → data URL, supaya ikut tercetak di PNG
  const hrefs = Array.from(new Set(Array.from(out.matchAll(/href="(https:[^"]+)"/g), (m) => m[1])));
  for (const h of hrefs) { const d = await inline(h.replace(/&amp;/g, "&")); if (d) out = out.split(`href="${h}"`).join(`href="${d}"`); }
  // Google Fonts → @font-face base64
  const imp = out.match(/@import url\('([^']+)'\);/);
  if (imp) {
    try {
      let css = await (await fetch(imp[1].replace(/&amp;/g, "&"))).text();
      const urls = Array.from(new Set(Array.from(css.matchAll(/url\((https:[^)]+)\)/g), (m) => m[1])));
      for (const u of urls) { const d = await inline(u); if (d) css = css.split(u).join(d); }
      out = out.replace(imp[0], css.replace(/\/\*[^*]*\*\//g, ""));
    } catch { /* font gagal dimuat → fallback sistem; teks tetap terbaca */ }
  }
  return out;
}
function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
export async function downloadSvg(svg: string, name: string) { save(new Blob([await selfContained(svg)], { type: "image/svg+xml" }), name + ".svg"); }
export async function downloadPng(svg: string, w: number, h: number, name: string) {
  const s = await selfContained(svg), img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  await img.decode();
  await new Promise((r) => setTimeout(r, 150));
  const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("Browser menolak ekspor PNG"); save(blob, name + ".png");
}
/** SVG → JPEG (Instagram hanya menerima JPEG untuk gambar). Latar diisi putih supaya transparansi tidak jadi hitam. */
export async function svgToJpeg(svg: string, w: number, h: number, quality = 0.92): Promise<Blob> {
  const s = await selfContained(svg), img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  await img.decode();
  await new Promise((r) => setTimeout(r, 150));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
  if (!blob) throw new Error("Browser menolak ekspor JPEG");
  return blob;
}
