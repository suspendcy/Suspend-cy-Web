import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { PaymentSettings } from "@/components/PaymentClient";
export default async function Pembayaran() {
  await requireRole(["owner"], "/dashboard/pengaturan/pembayaran");
  const sb = supabaseServer();
  const { data } = await sb.from("app_settings").select("value").eq("key", "payment").maybeSingle();
  const v = { qris_path: null, bank_text: "", note: "", ...(data?.value ?? {}) } as { qris_path: string | null; bank_text: string; note: string };
  const url = v.qris_path ? (await sb.storage.from("assets").createSignedUrl(v.qris_path, 600)).data?.signedUrl ?? null : null;
  return <><h1>Pembayaran</h1><p className="mute">QRIS statis dari bank Anda, tanpa gateway dan tanpa biaya bulanan. Klien mengunggah bukti, Anda menandai lunas di menu Keuangan.</p>
    <PaymentSettings initial={v} qrisUrl={url} /></>;
}
