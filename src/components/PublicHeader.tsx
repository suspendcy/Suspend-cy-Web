import Link from "next/link";
import { waHref } from "@/lib/contact";
export function PublicHeader() {
  return <header className="top"><div className="wrap row sp">
    <Link href="/" className="logo row" style={{ gap: 10, alignItems: "center" }} aria-label="Suspend-cy, go to home page">
      <img src="/logo-mark.png" alt="" width={44} height={44} style={{ objectFit: "contain" }} />
      <span style={{ lineHeight: 1.1 }}><b style={{ color: "#1E3A8A", letterSpacing: ".05em" }}>SUSPEND-CY</b><br /><small style={{ fontStyle: "italic", color: "#1E3A8A", fontSize: ".66rem", letterSpacing: ".06em" }}>DIGITAL CREATIVE AGENCY</small></span>
    </Link>
    <nav className="row small" aria-label="Main navigation">
      <Link href="/#layanan">Services</Link><Link href="/#faq">FAQ</Link><Link href="/masuk">Portal Client</Link><Link href="/daftar">Start a Project</Link>
      <a className="btn" href={waHref("Hi Suspend-cy, I would like to discuss my brand needs.")} target="_blank" rel="noopener">Free consultation</a>
    </nav>
  </div></header>;
}
