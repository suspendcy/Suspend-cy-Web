import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/tasks?client=&status= (owner semua, tim miliknya) · POST (owner) buat tugas manual */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "tim"]);
  const u = new URL(req.url).searchParams;
  let q = supabaseServer().from("tasks").select("id,client_id,title,step,role,assignee,status,due,created_at,clients(name)").order("due", { ascending: true, nullsFirst: false }).limit(300);
  if (u.get("client")) q = q.eq("client_id", u.get("client")!);
  if (u.get("status")) q = q.eq("status", u.get("status")!);
  return { tasks: must(await q) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ client_id?: string; title: string; step?: number; role?: string; assignee?: string; due?: string; brief?: string }>(req);
  const row = must(await supabaseServer().from("tasks").insert({ client_id: b.client_id ?? null, title: String(b.title).slice(0, 200), step: b.step ?? null, role: b.role ?? null, assignee: b.assignee ?? null, due: b.due ?? null, brief: b.brief ?? null }).select("id").single());
  return row;
});
