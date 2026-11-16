/**
 * brand_profile JSON — keluaran agent Intake, dibaca Style Resolver.
 * Engine "rules" (gratis) mengisi dari form + brand kit + data IG; engine "ai" (opsional) memperkaya.
 * Field yang diedit manusia dicatat di overrides dan tidak pernah ditimpa agen.
 */
export type BrandProfile = {
  brand: { name: string; business_type: string; line: Line; one_liner: string };
  tone: { summary: string; address: string; do: string[]; dont: string[] };
  audience: { primary: string; secondary: string; pains: string[]; motivations: string[] };
  pillars: { name: string; goal: string; example: string }[];
  competitors: { name: string; handle: string; note: string }[];
  products: { name: string; price: string; note: string; hero: boolean }[];
  claims_allowed: string[];
  claims_forbidden: string[];
  prohibitions: string[];
  keywords: string[];
  hashtags: string[];
  instagram: { username: string; followers: number | null; posts_per_week: number | null; top_formats: string[]; summary: string };
};
export type Line = "umum" | "fnb" | "fashion_beauty" | "decor" | "retail" | "academic";

/** Definisi form untuk editor (halaman Klien). */
export const PROFILE_FIELDS: { path: string; label: string; type: "text" | "textarea" | "list" | "table" | "select"; hint?: string; columns?: { key: string; label: string; kind?: "bool" }[]; options?: [string, string][] }[] = [
  { path: "brand.one_liner", label: "Satu kalimat tentang brand", type: "textarea", hint: "Apa yang dijual, untuk siapa, bedanya apa." },
  { path: "brand.line", label: "Lini bisnis", type: "select", options: [["umum", "Umum"], ["fnb", "F&B"], ["fashion_beauty", "Fashion & beauty"], ["decor", "Decor & event"], ["retail", "Retail & grosir"], ["academic", "Pendidikan & profesional"]] },
  { path: "tone.summary", label: "Tone / suara brand", type: "textarea" },
  { path: "tone.address", label: "Sapaan ke audiens", type: "text", hint: "kamu, Kak, Anda, Bunda, …" },
  { path: "tone.do", label: "Tone: lakukan", type: "list" },
  { path: "tone.dont", label: "Tone: hindari", type: "list" },
  { path: "audience.primary", label: "Audiens utama", type: "textarea" },
  { path: "audience.secondary", label: "Audiens kedua", type: "text" },
  { path: "audience.pains", label: "Masalah audiens", type: "list" },
  { path: "audience.motivations", label: "Alasan audiens membeli", type: "list" },
  { path: "pillars", label: "Pilar konten", type: "table", columns: [{ key: "name", label: "Pilar" }, { key: "goal", label: "Tujuan" }, { key: "example", label: "Contoh ide" }] },
  { path: "products", label: "Produk / layanan", type: "table", columns: [{ key: "name", label: "Nama" }, { key: "price", label: "Harga" }, { key: "note", label: "Catatan" }, { key: "hero", label: "Andalan", kind: "bool" }] },
  { path: "competitors", label: "Kompetitor", type: "table", hint: "Untuk membedakan diri, bukan untuk ditiru.", columns: [{ key: "name", label: "Nama" }, { key: "handle", label: "Akun" }, { key: "note", label: "Bedanya dengan kita" }] },
  { path: "claims_allowed", label: "Klaim yang BOLEH (ada buktinya)", type: "list" },
  { path: "claims_forbidden", label: "Klaim yang TIDAK BOLEH", type: "list" },
  { path: "prohibitions", label: "Larangan lain dari klien", type: "list", hint: "Warna, kata, gaya, topik, pesaing yang tidak boleh disebut, …" },
  { path: "keywords", label: "Kata kunci brand", type: "list" },
  { path: "hashtags", label: "Hashtag brand", type: "list" }
];

export const LINE_OF: Record<string, Line> = {
  "Kuliner / F&B": "fnb", "Fashion": "fashion_beauty", "Kecantikan & perawatan": "fashion_beauty", "Kesehatan": "umum", "Pendidikan": "academic",
  "Properti": "decor", "Dekorasi & event": "decor", "Retail & grosir": "retail", "Jasa profesional": "academic", "Teknologi": "umum", "Komunitas / yayasan": "umum", "Lainnya": "umum"
};
/** Template awal per lini (dipakai engine rules; selalu ditandai perlu dicek). */
export const LINE_TEMPLATE: Record<Line, { audience: string; pains: string[]; motivations: string[]; pillars: [string, string, string][]; forbidden: string[] }> = {
  fnb: { audience: "Warga sekitar & pekerja usia 18–35 yang mencari tempat/menu andalan", pains: ["Bingung pilih menu", "Takut rasa tidak sesuai foto"], motivations: ["Rasa konsisten", "Harga sepadan", "Tempat nyaman untuk nongkrong"],
    pillars: [["Menu & proses", "Bikin lapar dan percaya kualitas", "Proses racik menu andalan dari dekat"], ["Cerita tempat & tim", "Kedekatan", "Sehari bersama barista/koki"], ["Promo & momen", "Kunjungan", "Paket hemat akhir pekan"], ["Suara pelanggan", "Bukti sosial", "Ulasan pelanggan setia"]],
    forbidden: ["Klaim \"halal\" tanpa sertifikat", "Klaim kesehatan (\"menyehatkan\", \"menurunkan berat badan\") tanpa dasar", "\"Terenak/nomor 1\" tanpa bukti"] },
  fashion_beauty: { audience: "Perempuan 18–34 yang peduli penampilan dan perawatan diri", pains: ["Takut tidak cocok di kulit/badan", "Bingung memilih produk"], motivations: ["Hasil terlihat", "Bahan aman", "Gaya yang mewakili diri"],
    pillars: [["Edukasi & cara pakai", "Kepercayaan", "Urutan pakai yang benar"], ["Detail produk", "Keinginan beli", "Tekstur & bahan close-up"], ["Bukti & ulasan", "Bukti sosial", "Sebelum-sesudah jujur (dengan izin)"], ["Gaya hidup", "Kedekatan", "Rutinitas pagi pelanggan"]],
    forbidden: ["Klaim medis (\"menyembuhkan\", \"menghilangkan jerawat permanen\")", "\"100% aman untuk semua kulit\"", "Hasil instan tanpa bukti", "Klaim BPOM tanpa nomor registrasi"] },
  decor: { audience: "Pasangan & keluarga yang merencanakan acara, serta pemilik properti", pains: ["Takut hasil beda dengan konsep", "Anggaran membengkak"], motivations: ["Konsep tereksekusi rapi", "Detail yang berkesan"],
    pillars: [["Portofolio acara", "Kepercayaan", "Tur dekor satu acara"], ["Dari konsep ke panggung", "Keahlian", "Sketsa → hasil jadi"], ["Palet & tema", "Inspirasi", "Palet emerald untuk akad"], ["Cerita klien", "Emosi", "Momen paling berkesan menurut pengantin"]],
    forbidden: ["Memakai foto acara tanpa izin klien", "Menjanjikan harga pasti sebelum survei"] },
  retail: { audience: "Pemilik usaha & pembeli grosir/eceran yang mencari stok lengkap dan harga jelas", pains: ["Stok habis", "Harga tidak jelas"], motivations: ["Harga bertingkat", "Stok selalu ada", "Pengiriman aman"],
    pillars: [["Produk & stok", "Penjualan", "Barang baru masuk minggu ini"], ["Tips usaha", "Kepercayaan", "Cara menghitung modal"], ["Promo & harga", "Konversi", "Harga grosir mulai 1 dus"], ["Toko & tim", "Kedekatan", "Tur gudang"]],
    forbidden: ["Angka omzet/keuntungan yang tidak berasal dari klien", "\"Pasti untung\" / \"balik modal cepat\"", "\"Termurah\" tanpa data"] },
  academic: { audience: "Calon mahasiswa/klien profesional dan orang tua/pengambil keputusan", pains: ["Takut salah pilih", "Informasi tidak jelas"], motivations: ["Reputasi", "Prospek karier", "Pengalaman nyata alumni"],
    pillars: [["Program & keahlian", "Kepercayaan", "Kenapa harus prodi ini dalam 10 detik"], ["Cerita orang", "Kedekatan", "Alumni & dosen"], ["Pencapaian & data", "Reputasi", "Peringkat & penghargaan (bersumber)"], ["Info & jadwal", "Aksi", "Pendaftaran gelombang 2"]],
    forbidden: ["\"Pasti diterima kerja\"", "Peringkat/data tanpa sumber", "Membandingkan institusi lain secara negatif"] },
  umum: { audience: "Calon pelanggan di area layanan klien", pains: ["Belum kenal brand", "Ragu kualitas"], motivations: ["Solusi jelas", "Pelayanan ramah"],
    pillars: [["Edukasi", "Kepercayaan", "Tips seputar layanan"], ["Produk/layanan", "Penjualan", "Kenalan dengan layanan andalan"], ["Di balik layar", "Kedekatan", "Tim & proses kerja"], ["Bukti", "Bukti sosial", "Cerita pelanggan"]],
    forbidden: ["\"Terbaik/nomor 1\" tanpa bukti", "Testimoni karangan"] }
};
export const BASE_FORBIDDEN = ["Klaim tanpa bukti yang bisa ditunjukkan klien", "Testimoni atau angka yang dikarang"];

export function emptyProfile(): BrandProfile {
  return { brand: { name: "", business_type: "", line: "umum", one_liner: "" }, tone: { summary: "", address: "", do: [], dont: [] },
    audience: { primary: "", secondary: "", pains: [], motivations: [] }, pillars: [], competitors: [], products: [], claims_allowed: [], claims_forbidden: [], prohibitions: [], keywords: [], hashtags: [],
    instagram: { username: "", followers: null, posts_per_week: null, top_formats: [], summary: "" } };
}
type J = Record<string, unknown>;
export const get = (o: unknown, p: string): unknown => p.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as J)[k] : undefined), o);
export function set<T>(o: T, p: string, v: unknown): T {
  const r = structuredClone(o) as J, ks = p.split("."); let c = r;
  ks.slice(0, -1).forEach((k) => { if (!c[k] || typeof c[k] !== "object") c[k] = {}; c = c[k] as J; }); c[ks[ks.length - 1]] = v; return r as T;
}
const s = (v: unknown, n = 400) => String(v ?? "").trim().slice(0, n);
const arr = (v: unknown, n = 20, len = 200) => (Array.isArray(v) ? v : []).map((x) => s(x, len)).filter(Boolean).slice(0, n);
/** Rapikan profil dari sumber mana pun (AI, form, editor) ke bentuk baku. */
export function cleanProfile(p: unknown): BrandProfile {
  const e = emptyProfile(), x = (p ?? {}) as J;
  const lines: Line[] = ["umum", "fnb", "fashion_beauty", "decor", "retail", "academic"];
  const line = lines.includes(get(x, "brand.line") as Line) ? (get(x, "brand.line") as Line) : "umum";
  const rows = (v: unknown, keys: string[], n = 12) => (Array.isArray(v) ? v : []).map((r) => Object.fromEntries(keys.map((k) => [k, k === "hero" ? !!(r as J)?.[k] : s((r as J)?.[k], 300)])))
    .filter((r) => s((r as J).name ?? Object.values(r)[0]).length).slice(0, n);
  const num = (v: unknown) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
  return {
    brand: { name: s(get(x, "brand.name"), 120), business_type: s(get(x, "brand.business_type"), 80), line, one_liner: s(get(x, "brand.one_liner"), 300) },
    tone: { summary: s(get(x, "tone.summary"), 600), address: s(get(x, "tone.address"), 30), do: arr(get(x, "tone.do"), 10), dont: arr(get(x, "tone.dont"), 10) },
    audience: { primary: s(get(x, "audience.primary"), 400), secondary: s(get(x, "audience.secondary"), 200), pains: arr(get(x, "audience.pains"), 8), motivations: arr(get(x, "audience.motivations"), 8) },
    pillars: rows(x.pillars, ["name", "goal", "example"], 6) as BrandProfile["pillars"],
    competitors: rows(x.competitors, ["name", "handle", "note"], 8) as BrandProfile["competitors"],
    products: rows(x.products, ["name", "price", "note", "hero"], 20) as BrandProfile["products"],
    claims_allowed: arr(x.claims_allowed, 15), claims_forbidden: arr(x.claims_forbidden, 20), prohibitions: arr(x.prohibitions, 20),
    keywords: arr(x.keywords, 20, 40), hashtags: arr(x.hashtags, 15, 40).map((h) => (h.startsWith("#") ? h : "#" + h)),
    instagram: { username: s(get(x, "instagram.username"), 60).replace(/^@/, ""), followers: num(get(x, "instagram.followers")), posts_per_week: num(get(x, "instagram.posts_per_week")), top_formats: arr(get(x, "instagram.top_formats"), 4, 30), summary: s(get(x, "instagram.summary"), 500) }
  };
  void e;
}
/** Terapkan suntingan manual (path → nilai) di atas hasil otomatis. */
export function applyOverrides<T>(base: T, overrides: Record<string, unknown>): T {
  return Object.entries(overrides ?? {}).reduce((acc, [p, v]) => set(acc, p, v), base);
}
/** Path daun yang berbeda antara dua objek (array dihitung sebagai satu nilai). */
export function diffPaths(a: unknown, b: unknown, prefix = ""): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const isObj = (v: unknown) => v && typeof v === "object" && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a as J), ...Object.keys(b as J)])) Object.assign(out, diffPaths((a as J)[k], (b as J)[k], prefix ? `${prefix}.${k}` : k));
  } else if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) out[prefix] = b;
  return out;
}
