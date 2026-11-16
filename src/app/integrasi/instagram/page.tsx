import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getMe } from "@/lib/auth";
import { PublicHeader } from "@/components/PublicHeader";
/** Pilih Facebook Page (bila akun Facebook mengelola beberapa Page ber-Instagram). Token tetap di server. */
export const dynamic = "force-dynamic";
export default async function PilihPage({ searchParams }: { searchParams: { k?: string } }) {
  const me = await getMe(); if (!me) redirect("/masuk");
  const k = /^[0-9a-f-]{36}$/.test(searchParams.k ?? "") ? searchParams.k! : "";
  const { data } = k ? await supabaseAdmin().from("ig_connect_pending").select("user_id,pages,expires_at").eq("id", k).maybeSingle() : { data: null };
  const p = data as { user_id: string; pages: { page_id: string; page_name: string; username: string | null }[]; expires_at: string } | null;
  const ok = p && p.user_id === me.id && Date.parse(p.expires_at) > Date.now();
  return <div className="light"><PublicHeader /><main className="wrap" style={{ maxWidth: 520, padding: "32px 16px 64px" }}>
    <div className="card"><h1 style={{ marginTop: 0 }}>Pilih akun Instagram</h1>
      {!ok ? <p>Sesi pemilihan sudah habis. Silakan sambungkan ulang dari portal.</p> : <>
        <p className="mute">Akun Facebook Anda mengelola beberapa Page. Pilih Page yang terhubung ke Instagram brand yang akan kami unggah.</p>
        <form method="post" action="/api/integrations/meta/select"><input type="hidden" name="k" value={k} />
          {p!.pages.map((x, i) => <label key={x.page_id} className="chk2" style={{ display: "flex", gap: 8, padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
            <input type="radio" name="page" value={x.page_id} defaultChecked={i === 0} /> <span><b>@{x.username ?? "instagram"}</b><br /><span className="mute small">Page: {x.page_name}</span></span></label>)}
          <button className="btn" style={{ marginTop: 16 }}>Sambungkan</button></form></>}
    </div></main></div>;
}
