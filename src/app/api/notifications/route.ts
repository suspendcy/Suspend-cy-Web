import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET — 30 notifikasi terbaru untuk pengguna ini (RLS memilih: tim/owner = audiens team, klien = audiens client miliknya) + jumlah belum dibaca. POST {ids?: number[], all?: true} tandai dibaca. */
export const GET = route(async () => {
  const me = await apiRole(["owner", "tim", "klien"]), sb = supabaseServer();
  const list = must(await sb.from("notifications").select("id,client_id,kind,title,body,link,created_at").order("created_at", { ascending: false }).limit(30)) as { id: number }[];
  const reads = list.length ? (must(await sb.from("notification_reads").select("notification_id").eq("user_id", me.id).in("notification_id", list.map((n) => n.id))) as { notification_id: number }[]) : [];
  const seen = new Set(reads.map((r) => r.notification_id));
  const items = list.map((n) => ({ ...n, read: seen.has(n.id) }));
  return { items, unread: items.filter((n) => !n.read).length };
});
export const POST = route(async (req: Request) => {
  const me = await apiRole(["owner", "tim", "klien"]), sb = supabaseServer();
  const b = await body<{ ids?: number[]; all?: boolean }>(req);
  let ids = (b.ids ?? []).map(Number).filter(Boolean).slice(0, 100);
  if (b.all) ids = (must(await sb.from("notifications").select("id").order("created_at", { ascending: false }).limit(100)) as { id: number }[]).map((n) => n.id);
  if (ids.length) must(await sb.from("notification_reads").upsert(ids.map((id) => ({ notification_id: id, user_id: me.id })), { onConflict: "notification_id,user_id", ignoreDuplicates: true }));
  return { read: ids.length };
});
