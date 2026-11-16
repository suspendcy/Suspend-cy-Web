export function Placeholder({ title, desc, stage }: { title: string; desc: string; stage: string }) {
  return <>{title && <h1>{title}</h1>}<div className="card"><span className="tag sim">Menyusul — {stage}</span><p style={{ marginTop: 10 }}>{desc}</p>
    <p className="mute small">Tampilan dan logikanya sudah ada di prototipe. Di tahap ini halaman disiapkan dulu supaya menu sidebar tetap utuh; datanya disambungkan ke database pada tahap berikutnya.</p></div></>;
}
