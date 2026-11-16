import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { SideNav } from "@/components/SideNav";
import { NotificationBell } from "@/components/review/NotificationBell";
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole(["owner", "tim"], "/dashboard");
  return <div className="dark shell">
    <aside className="side">
      <Link href="/dashboard" className="logo" style={{ display: "block", margin: "0 12px 20px" }}>Suspend<b>-cy</b> <span className="mute small" style={{ fontWeight: 400 }}>Studio Ops</span></Link>
      <SideNav role={me.role} />
      <div className="mute small" style={{ margin: "24px 12px 0" }}>{me.name}<br /><span className="tag">{me.role === "owner" ? "Owner" : "Tim"}</span>
        <form action="/api/auth/signout" method="post"><button className="btn ghost" style={{ marginTop: 10, padding: "6px 10px" }}>Keluar</button></form></div>
    </aside>
    <main className="main"><div className="topbar"><NotificationBell /></div>{children}</main>
  </div>;
}
