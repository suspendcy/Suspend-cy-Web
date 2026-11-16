import { HttpError } from "@/lib/auth";
import { SCHEMA } from "./index";
/** Validasi isian referensi galeri (bagian F). */
const pick = (vals: string[], allowed: [string, string][]) => vals.filter((v) => allowed.some(([k]) => k === v));
export function cleanRef(b: Record<string, unknown>) {
  const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const out: Record<string, unknown> = {};
  if ("title" in b) out.title = s(b.title, 120);
  if ("kind" in b) { if (!SCHEMA.gallery.kinds.some(([k]) => k === b.kind)) throw new HttpError(400, "Jenis tidak dikenal"); out.kind = b.kind; }
  if ("roles" in b) out.roles = pick(Array.isArray(b.roles) ? b.roles.map(String) : [], SCHEMA.gallery.roles);
  if ("agents" in b) out.agents = pick(Array.isArray(b.agents) ? b.agents.map(String) : [], SCHEMA.gallery.agents);
  if ("line" in b) { if (!SCHEMA.gallery.lines.some(([k]) => k === b.line)) throw new HttpError(400, "Lini bisnis tidak dikenal"); out.line = b.line; }
  if ("mood" in b) out.mood = (Array.isArray(b.mood) ? b.mood : String(b.mood ?? "").split(",")).map((x) => s(x, 30)).filter(Boolean).slice(0, 6);
  for (const k of ["product", "credit", "stats"]) if (k in b) out[k] = s(b[k], 120) || null;
  if ("why" in b) { out.why = s(b.why, 1200); if ((out.why as string).length < 20) throw new HttpError(400, "Tulis \"kenapa ini bagus\" minimal 20 karakter"); }
  if ("featured" in b) out.featured = !!b.featured;
  if ("sort" in b) out.sort = Number(b.sort) || 0;
  if ("source" in b) out.source = b.source === "suspendcy" ? "suspendcy" : "eksternal";
  if ("storage_path" in b) { const p = b.storage_path ? String(b.storage_path) : null; if (p && !/^agency\/refs\/[A-Za-z0-9._-]+$/.test(p)) throw new HttpError(400, "Lokasi file tidak valid"); out.storage_path = p; }
  if ("url" in b) { const u = b.url ? String(b.url) : null; if (u && !/^https:\/\//.test(u)) throw new HttpError(400, "Tautan harus diawali https://"); out.url = u; }
  return out;
}
