import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
import { assertCanWork } from "@/lib/agents/access";
/**
 * GET contoh tulisan · POST {text, kind?, source?} tambah · POST {action:"import_ig"} ambil caption IG paling ramai ·
 * POST {action:"import_approved"} ambil copy yang sudah disetujui. Dipakai 3–5 sebagai few-shot Copywriter.
 */
export const GET = route(async (_req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]);
  return { samples: must(await supabaseServer().from("writing_samples").select("*").eq("client_id", params.id).order("featured", { ascending: false }).order("created_at", { ascending: false })) };
});
export const POST = route(async (req: Request, { params }: { params: { id: string } }) => {
  await apiRole(["owner", "tim"]); await assertCanWork(params.id);
  const b = await body<{ text?: string; kind?: string; source?: string; action?: string }>(req), sb = supabaseServer();
  const have = new Set(((must(await sb.from("writing_samples").select("text").eq("client_id", params.id)) as { text: string }[]) ?? []).map((x) => x.text.trim()));
  let rows: { client_id: string; text: string; kind: string; source: string; featured: boolean }[] = [];
  if (b.action === "import_ig") {
    const snap = must(await sb.from("ig_snapshots").select("media").eq("client_id", params.id).order("fetched_at", { ascending: false }).limit(1).maybeSingle()) as { media: { caption?: string; like_count?: number; comments_count?: number }[] } | null;
    if (!snap) throw new HttpError(400, "Belum ada data Instagram. Sambungkan IG atau tambah contoh manual.");
    rows = snap.media.filter((m) => (m.caption ?? "").replace(/#\S+/g, "").trim().length >= 40).sort((a, b2) => (b2.like_count ?? 0) + 3 * (b2.comments_count ?? 0) - (a.like_count ?? 0) - 3 * (a.comments_count ?? 0))
      .slice(0, 5).map((m) => ({ client_id: params.id, text: m.caption!.slice(0, 2200), kind: "caption", source: "instagram", featured: true }));
  } else if (b.action === "import_approved") {
    const ap = must(await sb.from("content_calendar").select("copy").eq("client_id", params.id).eq("copy_status", "approved").order("updated_at", { ascending: false }).limit(5)) as { copy: { caption: string } | null }[];
    rows = ap.filter((x) => x.copy?.caption).map((x) => ({ client_id: params.id, text: x.copy!.caption.slice(0, 2200), kind: "caption", source: "approved", featured: true }));
  } else {
    const t = String(b.text ?? "").trim(); if (t.length < 20) throw new HttpError(400, "Contoh tulisan minimal 20 karakter");
    rows = [{ client_id: params.id, text: t.slice(0, 2200), kind: ["caption", "hook", "script"].includes(String(b.kind)) ? String(b.kind) : "caption", source: ["client", "instagram", "approved", "manual"].includes(String(b.source)) ? String(b.source) : "manual", featured: true }];
  }
  rows = rows.filter((r) => !have.has(r.text.trim()));
  if (rows.length) must(await sb.from("writing_samples").insert(rows));
  return { added: rows.length };
});
