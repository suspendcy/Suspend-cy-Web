"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
type T = { id: string; title: string; artist: string | null; mood: string[]; energy: string; bpm: number | null; license: string; active: boolean };
async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
export function MusicLibrary() {
  const [list, setList] = useState<T[] | null>(null), [f, setF] = useState<File | null>(null), [m, setM] = useState({ title: "", artist: "", mood: "", energy: "sedang", bpm: "", license: "" });
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const load = () => api("/api/music").then((j) => setList(j.tracks)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function add() {
    if (!f) return; setBusy(true); setErr(null); setMsg(null);
    try {
      const u = await api("/api/music", "POST", { mode: "upload-url", filename: f.name, mime: f.type, size: f.size });
      const { error } = await supabaseBrowser().storage.from("assets").uploadToSignedUrl(u.path, u.token, f, { contentType: f.type });
      if (error) throw new Error("Unggah gagal: " + error.message);
      await api("/api/music", "POST", { mode: "register", storage_path: u.path, mime: f.type, size: f.size, title: m.title || f.name.replace(/\.[^.]+$/, ""), artist: m.artist, mood: m.mood.split(","), energy: m.energy, bpm: Number(m.bpm) || null, license: m.license });
      setMsg("Lagu ditambahkan"); setF(null); setM({ title: "", artist: "", mood: "", energy: "sedang", bpm: "", license: "" }); await load();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  return <div className="grid split-21">
    <div className="card"><h2>Pustaka ({list?.length ?? 0})</h2>
      {list === null ? <p className="mute">Memuat…</p> : !list.length ? <p className="mute">Belum ada lagu. Tanpa musik, video tetap dirender memakai suara asli footage.</p> :
        <div className="tbl"><table><thead><tr><th>Judul</th><th>Mood · energi</th><th>Lisensi</th><th /></tr></thead><tbody>{list.map((t) => <tr key={t.id} style={{ opacity: t.active ? 1 : 0.5 }}>
          <td><b>{t.title}</b><div className="small mute">{t.artist ?? ""}{t.bpm ? ` · ${t.bpm} BPM` : ""}</div></td><td className="small">{t.mood.join(", ") || "–"} · {t.energy}</td><td className="small">{t.license}</td>
          <td><button className="btn ghost" style={{ padding: "2px 10px" }} onClick={() => api(`/api/music/${t.id}`, "PATCH", { active: !t.active }).then(load)}>{t.active ? "Nonaktifkan" : "Aktifkan"}</button></td></tr>)}</tbody></table></div>}
    </div>
    <div className="card"><h2>Tambah lagu</h2>
      <label htmlFor="mu-f">File audio (mp3/m4a/wav, maks 30 MB)</label><input id="mu-f" type="file" accept="audio/*" onChange={(e) => setF(e.target.files?.[0] ?? null)} />
      <label htmlFor="mu-t">Judul</label><input id="mu-t" value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} />
      <label htmlFor="mu-a">Artis</label><input id="mu-a" value={m.artist} onChange={(e) => setM({ ...m, artist: e.target.value })} />
      <label htmlFor="mu-m">Mood (pisahkan koma)</label><input id="mu-m" value={m.mood} onChange={(e) => setM({ ...m, mood: e.target.value })} placeholder="hangat, santai, pagi" />
      <div className="grid g2"><div><label htmlFor="mu-e">Energi</label><select id="mu-e" value={m.energy} onChange={(e) => setM({ ...m, energy: e.target.value })}><option value="tenang">Tenang</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option></select></div>
        <div><label htmlFor="mu-b">BPM (opsional)</label><input id="mu-b" type="number" value={m.bpm} onChange={(e) => setM({ ...m, bpm: e.target.value })} /></div></div>
      <label htmlFor="mu-l">Sumber & lisensi (wajib)</label><textarea id="mu-l" rows={2} value={m.license} onChange={(e) => setM({ ...m, license: e.target.value })} placeholder="YouTube Audio Library — boleh komersial, tanpa atribusi" />
      <button className="btn" style={{ marginTop: 10 }} disabled={busy || !f || m.license.trim().length < 8} onClick={add}>{busy ? "Mengunggah…" : "Tambah ke pustaka"}</button>
      {msg && <p className="tag ok" role="status">{msg}</p>}{err && <p className="err">{err}</p>}</div>
  </div>;
}
