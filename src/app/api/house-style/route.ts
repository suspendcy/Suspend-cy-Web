import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { cleanRules } from "@/lib/house-style";
/**
 * GET  /api/house-style?client=&id=  — riwayat versi (owner & tim membaca). Dengan ?id= → satu versi lengkap.
 * POST /api/house-style {rules, notes, title?, client_id?} — owner menerbitkan versi baru (versi lama terkunci). Draf kerja dihapus.
 */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url).searchParams, c = u.get("client"), id = u.get("id"), sb = supabaseServer();
  if (id) return { version: must(await sb.from("house_style").select("*").eq("id", id).maybeSingle()) };
  let q = sb.from("house_style").select("id,client_id,version,title,notes,is_active,schema_version,created_at,created_by").order("version", { ascending: false });
  q = c ? q.eq("client_id", c) : q.is("client_id", null);
  return { versions: must(await q) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ rules: unknown; notes?: string; title?: string; client_id?: string | null }>(req);
  const notes = String(b.notes ?? "").trim();
  if (notes.length < 5) throw new HttpError(400, "Tulis catatan perubahan, mis. \"Safe zone TikTok diperbarui\"");
  const { rules, errors } = cleanRules(b.rules);
  if (!b.client_id && errors.length) throw Object.assign(new HttpError(400, "Ada isian yang perlu diperbaiki"), { fields: Object.fromEntries(errors.map((e, i) => [String(i), e])) });
  const sb = supabaseServer();
  const row = must(await sb.from("house_style").insert({ client_id: b.client_id ?? null, version: 0, rules, notes: notes.slice(0, 300), title: (b.title || "House Style Suspend-cy").slice(0, 80), schema_version: 2 }).select("id,version").single());
  await sb.from("house_style_drafts").delete().eq("scope", b.client_id ?? "agency");
  return row;
});
