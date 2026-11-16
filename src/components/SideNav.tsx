"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
/** Menu sidebar SAMA dengan prototipe (isi tidak diubah). Tim tidak melihat Keuangan & Strategi. */
const MENU = [["/dashboard", "Dashboard"], ["/dashboard/tugas", "Tugas"], ["/dashboard/kalender", "Kalender"], ["/dashboard/klien", "Klien"], ["/dashboard/tim", "Tim"], ["/dashboard/keuangan", "Keuangan"], ["/dashboard/strategi", "Strategi"], ["/dashboard/pengaturan", "Pengaturan"]] as const;
export function SideNav({ role }: { role: string }) {
  const p = usePathname();
  return <nav aria-label="Menu utama">{MENU.filter(([h]) => role === "owner" || !["/dashboard/keuangan", "/dashboard/strategi"].includes(h)).map(([h, l]) => {
    const on = h === "/dashboard" ? p === h : p.startsWith(h);
    return <Link key={h} href={h} aria-current={on ? "page" : undefined}>{l}</Link>;
  })}</nav>;
}
