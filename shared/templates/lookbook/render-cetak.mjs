// Render lookbook HTML → PDF siap cetak + JPEG per halaman.
// Pakai: node render-cetak.mjs <lookbook.html> <folder-keluaran> [A4|A3] [bleed-mm]
// Setiap halaman di HTML = elemen <section class="halaman">. Ukuran halaman diatur script ini
// (landscape + bleed), jadi desain di HTML pakai unit mm atau % terhadap .halaman.
// Butuh Playwright (sudah terpasang di sesi cloud Claude Code).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

// require() memakai NODE_PATH juga, jadi Playwright global atau lokal sama-sama terbaca.
const { chromium } = createRequire(import.meta.url)('playwright');

const [src, out = 'hasil-cetak', kertas = 'A4', bleedArg = '3'] = process.argv.slice(2);
if (!src) { console.error('Pakai: node render-cetak.mjs <lookbook.html> <folder> [A4|A3] [bleed-mm]'); process.exit(1); }

const UKURAN = { A4: [297, 210], A3: [420, 297] }; // landscape, mm
if (!UKURAN[kertas]) { console.error('Kertas harus A4 atau A3'); process.exit(1); }
const bleed = Number(bleedArg);
const [w, h] = UKURAN[kertas].map(v => v + bleed * 2);
const MM = 96 / 25.4;                 // px CSS per mm
const DPI = 300, skala = DPI / 96;     // JPEG 300 dpi

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: Math.round(w * MM), height: Math.round(h * MM) },
  deviceScaleFactor: skala,
});
await page.goto(pathToFileURL(resolve(src)).href, { waitUntil: 'networkidle' });
await page.addStyleTag({ content: `
  @page { size: ${w}mm ${h}mm; margin: 0 }
  html, body { margin: 0; padding: 0 }
  section.halaman { width: ${w}mm; height: ${h}mm; overflow: hidden; position: relative;
    break-after: page; box-sizing: border-box; padding: ${bleed}mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact }` });
await page.evaluate(() => document.fonts.ready);

const n = await page.locator('section.halaman').count();
if (!n) { console.error('Tidak ada <section class="halaman"> di HTML'); process.exit(1); }

await page.pdf({ path: join(out, 'lookbook-cetak.pdf'), width: `${w}mm`, height: `${h}mm`, printBackground: true });
for (let i = 0; i < n; i++) {
  const nama = `hal-${String(i + 1).padStart(2, '0')}.jpg`;
  await page.locator('section.halaman').nth(i).screenshot({ path: join(out, nama), type: 'jpeg', quality: 95 });
}
await browser.close();
console.log(`Selesai: ${n} halaman, ${kertas} landscape + bleed ${bleed} mm (${w}x${h} mm), JPEG ${DPI} dpi → ${out}`);
