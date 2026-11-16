import { supabaseServer } from "@/lib/supabase/server";
import { route, must } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** GET ?period=YYYY-MM|YYYY — ringkasan Keuangan (owner): pemasukan per klien, biaya tim, bagi hasil, invoice, anomali, konfirmasi transfer manual. */
export const GET = route(async (req: Request) => {
  await apiRole(["owner"]);
  const period = new URL(req.url).searchParams.get("period") ?? new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(period)) throw new HttpError(400, "Periode tidak valid");
  const sb = supabaseServer(), d0 = period.length === 4 ? `${period}-01-01` : `${period}-01`;
  const d1 = period.length === 4 ? `${Number(period) + 1}-01-01` : new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5)), 1)).toISOString().slice(0, 10);
  const [summary, invoices, anomalies, pending, costs, members, settings, clients] = await Promise.all([
    must(await sb.rpc("finance_summary", { p_period: period })),
    must(await sb.from("invoices").select("id,client_id,number,title,total,status,source,period,issued_on,due_on,paid_at,clients(name),payments(status,amount,paid_amount,provider,method,paid_at),invoice_reminders(kind,sent_at)").neq("status", "void").order("created_at", { ascending: false }).limit(60)),
    must(await sb.from("finance_anomalies").select("id,kind,expected,actual,detail,status,created_at,invoices(number),clients(name)").eq("status", "open").order("created_at", { ascending: false })),
    must(await sb.from("payments").select("id,amount,created_at,claimed_at,proof_asset_id,proof_read,invoices(number,title,clients(name))").eq("provider", "manual").eq("status", "pending").order("claimed_at", { ascending: false, nullsFirst: false })),
    must(await sb.from("team_costs").select("id,spent_on,kind,member_id,payee,client_id,amount,note,profiles(full_name),clients(name)").gte("spent_on", d0).lt("spent_on", d1).order("spent_on", { ascending: false })),
    must(await sb.from("profiles").select("id,full_name,job_role").in("role", ["owner", "tim"]).eq("active", true).order("full_name")),
    must(await sb.from("app_settings").select("value").eq("key", "finance").maybeSingle()),
    must(await sb.from("clients").select("id,name,internal_no_fee").order("name"))
  ]) as [unknown, unknown[], unknown[], { proof_asset_id: string | null }[], unknown[], unknown[], { value: unknown } | null, unknown[]];
  const withProof = await Promise.all(pending.map(async (p) => {
    if (!p.proof_asset_id) return { ...p, proof_url: null };
    const { data: a } = await sb.from("assets").select("storage_path,url").eq("id", p.proof_asset_id).maybeSingle();
    return { ...p, proof_url: a?.url ?? (a?.storage_path ? (await sb.storage.from("assets").createSignedUrl(a.storage_path, 600)).data?.signedUrl ?? null : null) };
  }));
  return { period, summary, invoices, anomalies, pending: withProof, costs, members, settings: settings?.value ?? {}, clients, gateway: process.env.PAYMENT_PROVIDER ?? "manual" };
});
