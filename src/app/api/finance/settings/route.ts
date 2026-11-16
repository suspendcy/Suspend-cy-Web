import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { apiRole, HttpError } from "@/lib/auth";
/** PUT {shares:[{name,pct}], reminder_days:number[], due_days} — bagi hasil (total 100%) & jadwal pengingat. */
export const PUT = route(async (req: Request) => {
  await apiRole(["owner"]);
  const b = await body<{ shares: { name: string; pct: number }[]; reminder_days?: number[]; due_days?: number }>(req);
  const shares = (b.shares ?? []).map((s) => ({ name: String(s.name).trim().slice(0, 60), pct: Math.round(Number(s.pct) * 100) / 100 })).filter((s) => s.name);
  if (!shares.length || Math.abs(shares.reduce((a, s) => a + s.pct, 0) - 100) > 0.01) throw new HttpError(400, "Total bagi hasil harus 100%");
  const days = Array.from(new Set((b.reminder_days ?? [-3, 0, 3, 7]).map((d) => Math.round(Number(d))).filter((d) => d >= -14 && d <= 60))).sort((a, c) => a - c);
  must(await supabaseServer().from("app_settings").upsert({ key: "finance", value: { shares, reminder_days: days, due_days: Math.min(60, Math.max(1, Math.round(Number(b.due_days) || 7))) }, updated_at: new Date().toISOString() }));
  return { saved: true };
});
