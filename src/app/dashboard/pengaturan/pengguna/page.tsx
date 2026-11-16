import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { RoleSelect } from "@/components/OwnerActions";
import { tgl } from "@/lib/format";
export default async function Pengguna() {
  const me = await requireRole(["owner"], "/dashboard/pengaturan/pengguna");
  const { data } = await supabaseServer().from("profiles").select("id,email,full_name,role,active,created_at").order("created_at");
  return <><h1>Pengguna & peran</h1><p className="mute">Orang baru otomatis menjadi <b>klien</b> saat pertama kali masuk. Naikkan ke tim atau owner di sini.</p>
    <div className="card tbl"><table><thead><tr><th>Nama</th><th>Email</th><th>Sejak</th><th>Peran</th></tr></thead><tbody>
      {(data ?? []).map((p: { id: string; email: string; full_name: string | null; role: string; active: boolean; created_at: string }) => <tr key={p.id}><td>{p.full_name ?? "–"}</td><td className="small">{p.email}</td><td className="small">{tgl(p.created_at)}</td><td><RoleSelect id={p.id} role={p.role} active={p.active} self={p.id === me.id} /></td></tr>)}
    </tbody></table></div></>;
}
