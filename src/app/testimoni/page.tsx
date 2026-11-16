import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { PublicHeader } from "@/components/PublicHeader";
export const revalidate = 300;
export const metadata = { title: "Client testimonials · Suspend-cy Studio" };
type T = { id: string; display_name: string; display_role: string | null; quote: string; rating: number | null; highlights: string[]; shown_at: string };
/** Halaman publik testimoni: hanya yang diizinkan klien DAN periodenya sudah selesai tayang. Isi apa adanya, tidak disunting. */
export default async function Testimoni() {
  const { data } = await supabaseServer().from("testimonials_public").select("id,display_name,display_role,quote,rating,highlights,shown_at").order("shown_at", { ascending: false }).limit(60);
  const list = (data ?? []) as T[], rated = list.filter((t) => t.rating), avg = rated.length ? rated.reduce((a, t) => a + (t.rating ?? 0), 0) / rated.length : 0;
  return <div className="light"><PublicHeader />
    <main className="wrap" style={{ padding: "48px 16px 64px", maxWidth: 960 }}>
      <p className="mute small">Testimonials</p>
      <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.8rem)", maxWidth: 720 }}>What our clients say about working with us</h1>
      <p className="mute" style={{ maxWidth: 640 }}>Every testimonial is written by the client through their portal, shown only after all content for that period has gone live, and only with their permission. We never edit what they write.</p>
      {rated.length > 0 && <p><b style={{ fontSize: "1.4rem" }}>{avg.toFixed(1)}</b> <span aria-label={`${avg.toFixed(1)} out of 5`}>{"★".repeat(Math.round(avg))}<span className="mute">{"★".repeat(5 - Math.round(avg))}</span></span> <span className="mute small">from {rated.length} ratings</span></p>}
      {!list.length ? <div className="card"><p className="mute" style={{ margin: 0 }}>No testimonials to show yet. They appear here once a client project has finished publishing and the client has given permission.</p></div>
        : <div className="grid g2">{list.map((t) => <figure key={t.id} className="card" style={{ margin: 0 }}>
            {t.rating && <div aria-label={`${t.rating} out of 5`}>{"★".repeat(t.rating)}<span className="mute">{"★".repeat(5 - t.rating)}</span></div>}
            <blockquote style={{ margin: "8px 0" }}>“{t.quote}”</blockquote>
            {!!t.highlights?.length && <div className="row" style={{ gap: 6, marginBottom: 8 }}>{t.highlights.slice(0, 3).map((h) => <span key={h} className="tag">{h}</span>)}</div>}
            <figcaption className="mute small">{t.display_name}{t.display_role ? ", " + t.display_role : ""}</figcaption></figure>)}</div>}
      <div className="row" style={{ marginTop: 28 }}><Link href="/daftar" className="btn">Start a project</Link><Link href="/" className="btn ghost">Back to home</Link></div>
    </main>
    <footer className="top"><div className="wrap mute small">© Suspend-cy Studio · Pantas Group</div></footer>
  </div>;
}
