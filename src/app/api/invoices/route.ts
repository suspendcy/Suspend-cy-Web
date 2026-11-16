import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole } from "@/lib/auth";
/** GET /api/invoices (owner semua; klien yang terbit miliknya) · POST (owner) buat draf invoice */
export const GET = route(async (req: Request) => {
  await apiRole(["owner", "klien"]);
  const c = new URL(req.url).searchParams.get("client");
  let q = supabaseServer().from("invoices").select("id,client_id,number,title,subtotal,ppn,total,status,issued_on,due_on,paid_at").order("created_at", { ascending: false });
  if (c) q = q.eq("client_id", c);
  return { invoices: must(await q) };
});
export const POST = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ client_id: string; title: string; items: { name: string; desc?: string; qty: number; price: number }[]; tax_mode?: string; due_on?: string; trigger?: string }>(req);
  const items = (b.items ?? []).map((i) => ({ name: String(i.name).slice(0, 160), desc: i.desc?.slice(0, 400) ?? "", qty: Math.max(0, Number(i.qty) || 0), price: Math.max(0, Math.round(Number(i.price) || 0)) }));
  return must(await supabaseServer().from("invoices").insert({ client_id: b.client_id, title: b.title, items, tax_mode: b.tax_mode ?? "none", due_on: b.due_on ?? null, trigger: b.trigger ?? null, status: b.trigger ? "scheduled" : "draft" }).select("id,subtotal,ppn,total").single());
});
