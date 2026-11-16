import Link from "next/link";
import { getMe } from "@/lib/auth";
import { mailProvider } from "@/lib/email";
import { gcalEnabled } from "@/lib/calendar";
/** Ringkasan mode layanan luar yang sedang aktif (dibaca dari environment). */
function ModeCard() {
  const mail = mailProvider(), pay = process.env.PAYMENT_PROVIDER ?? "manual", ver = process.env.VERIFY_PROVIDER ?? "dummy";
  const Row = ({ k, v, ok }: { k: string; v: string; ok: boolean }) => <tr><td>{k}</td><td><span className={`tag ${ok ? "ok" : "sim"}`}>{v}</span></td></tr>;
  return <div className="card"><h3>Layanan yang aktif</h3><table><tbody>
    <Row k="Email" v={{ smtp: "SMTP (gratis)", resend: "Resend", dummy: "Simulasi — belum terkirim" }[mail]} ok={mail !== "dummy"} />
    <Row k="Pembayaran" v={{ manual: "QRIS manual (gratis)", dummy: "Simulasi" }[pay] ?? pay} ok={pay !== "dummy"} />
    <Row k="Verifikasi" v={ver === "email" ? "Kode via email" : "Simulasi (kode di layar)"} ok={ver === "email"} />
    <Row k="WhatsApp" v="Antrean wa.me (gratis, kirim manual)" ok />
    <Row k="Kalender" v={gcalEnabled() ? "Google Calendar + Meet" : "Undangan .ics via email"} ok /></tbody></table></div>;
}
export default async function Pengaturan() {
  const me = (await getMe())!;
  const items = [
    ["/dashboard/pengaturan/house-style", "House Style", "Panduan identitas, desain, video, copy, checklist, dan galeri referensi. Berversi.", true],
    ["/dashboard/pengaturan/musik", "Musik berlisensi", "Pustaka lagu untuk Agent Editor. Hanya lagu dengan keterangan lisensi yang dipakai.", true],
    ["/dashboard/pengaturan/otomasi", "Otomasi & job", "Pantau orchestrator: job yang berjalan, gagal, dan riwayat retry.", true],
    ["/dashboard/pengaturan/pengguna", "Pengguna & peran", "Atur siapa owner, tim, atau klien.", true],
    ["/dashboard/pengaturan/pembayaran", "Pembayaran (QRIS)", "Unggah atau ganti QRIS dan info rekening.", true]
  ] as const;
  return <><h1>Pengaturan</h1>
    {me.role !== "owner" ? <div className="grid g2"><Link href="/dashboard/pengaturan/house-style" className="card" style={{ textDecoration: "none" }}><h3>House Style</h3><p className="mute small">Acuan wajib sebelum mengerjakan desain, video, dan copy. Diatur owner.</p></Link>
        <div className="card"><p className="mute">Pengaturan lain dikelola owner. Hubungi Riko atau Jossie bila ada yang perlu diubah.</p></div></div>
      : <div className="grid g2">{items.map(([h, t, d]) => <Link key={h} href={h} className="card" style={{ textDecoration: "none" }}><h3>{t}</h3><p className="mute small">{d}</p></Link>)}
        <ModeCard /></div>}
  </>;
}
