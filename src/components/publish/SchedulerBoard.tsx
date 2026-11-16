"use client";
import { useEffect, useMemo, useState } from "react";
import { FORMAT_LABEL } from "@/lib/agents/strategy";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { svgToJpeg } from "@/lib/design/export";
import { captionStats } from "@/lib/publish/graph";

type Media = { asset_id: string; type: "image" | "video"; role?: "cover" };
type Design = { id: string; frame: number; width: number; height: number; svg: string; status: string };
type Log = { step: string; ok: boolean; message: string; code: string | null; at: string };
type Slot = {
  id: string; title: string | null; format: string; pillar: string | null; period: string | null; publish_at: string; status: string; copy_status: string;
  publish_mode: string; publish_status: string; publish_media: Media[]; caption_draft: string; final_checks: { level: string; msg: string }[];
  permalink: string | null; published_at: string | null; publish_attempts: number; publish_error: string | null; next_try_at: string | null;
  designs: Design[]; video: { output_asset_id: string | null; thumb_asset_id: string | null; url: string | null; thumb_url: string | null; duration_s: number | null } | null;
  media_urls: Record<string, string | null>; logs: Log[];
};
type Conn = { connected: boolean; via: string | null; username: string | null; page_name: string | null; can_publish: boolean; last_error: string | null } | null;
type Data = { connection: Conn; meta_enabled: boolean; dry_run: boolean; period_done: { done_at: string; source: string } | null; slots: Slot[] };

async function api(url: string, method = "GET", data?: unknown) { const r = await fetch(url, { method, headers: data ? { "content-type": "application/json" } : undefined, body: data ? JSON.stringify(data) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Gagal"); return j; }
const wibInput = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 16);
const fromWib = (v: string) => new Date(`${v}:00+07:00`).toISOString();
const jamWib = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const FL = FORMAT_LABEL as Record<string, string>;
const isVideo = (f: string) => ["reels", "video"].includes(f);

/** Status gabungan untuk tampilan. */
function state(s: Slot): { key: string; label: string; cls: string } {
  if (s.status === "published" || s.publish_status === "published") return { key: "published", label: "Sudah tayang", cls: "ok" };
  if (s.publish_status === "failed") return { key: "failed", label: "Gagal unggah", cls: "bad" };
  if (s.publish_status === "manual_due") return { key: "manual", label: "Waktunya unggah manual", cls: "warn" };
  if (s.publish_status === "processing") return { key: "processing", label: "Sedang diunggah…", cls: "warn" };
  if (s.status === "scheduled" && s.publish_status === "scheduled") return s.publish_attempts > 0 ? { key: "retry", label: `Dicoba lagi (${s.publish_attempts}/5)`, cls: "warn" } : { key: "scheduled", label: s.publish_mode === "auto" ? "Terjadwal · otomatis" : "Terjadwal · manual", cls: "" };
  if (s.status === "approved") return { key: "ready", label: s.publish_status === "cancelled" ? "Dibatalkan · siap dijadwalkan lagi" : "Siap cek akhir", cls: "warn" };
  return { key: "wait", label: s.status === "revise" ? "Sedang direvisi" : "Belum disetujui klien", cls: "" };
}

/**
 * Scheduler (Kalender): Gerbang 3 cek akhir → jadwal → unggah otomatis via Meta Graph API (atau manual),
 * dengan log per langkah, retry otomatis, dan aksi pemulihan untuk tim.
 */
export function SchedulerBoard({ clientId, month, isOwner }: { clientId: string; month: string; isOwner: boolean }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null), [logs, setLogs] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState<string | null>(null), [filter, setFilter] = useState("all");
  const load = async () => { if (!clientId) return; setErr(null); try { setD(await api(`/api/publish?client=${clientId}&month=${month}`)); } catch (e) { setErr((e as Error).message); } };
  useEffect(() => { setD(null); load(); }, [clientId, month]); // eslint-disable-line
  useEffect(() => { if (!d?.slots.some((s) => ["processing"].includes(s.publish_status))) return; const t = setInterval(load, 20000); return () => clearInterval(t); }, [d]); // eslint-disable-line
  const metaQ = typeof window !== "undefined" ? new URLSearchParams(location.search).get("meta") : null;
  if (!clientId) return <div className="card" style={{ marginBottom: 16 }}><h2 style={{ marginTop: 0 }}>Jadwal tayang & unggah</h2><p className="mute small" style={{ margin: 0 }}>Pilih klien untuk melihat antrean cek akhir, jadwal unggah Instagram, dan log unggahan.</p></div>;
  const act = async (s: Slot, action: string, extra: Record<string, unknown> = {}) => {
    setBusy(s.id); setErr(null); setMsg(null);
    try { await api(`/api/slots/${s.id}/publish`, "POST", { action, ...extra }); setMsg({ reschedule: "Jadwal diperbarui", cancel: "Jadwal dibatalkan", retry: "Dicoba lagi dalam 1 menit", manual: "Ditandai sudah tayang" }[action] ?? "Tersimpan"); await load(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };
  const c = d?.connection, rows = (d?.slots ?? []).map((s) => ({ s, st: state(s) }));
  const count = (k: string) => rows.filter((r) => r.st.key === k).length;
  const shown = rows.filter((r) => filter === "all" || r.st.key === filter || (filter === "scheduled" && r.st.key === "retry"));
  const cur = d?.slots.find((s) => s.id === open) ?? null;
  return <section className="card" style={{ marginBottom: 16 }}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Jadwal tayang & unggah</h2>
      <span className="row" style={{ gap: 6 }}>
        {d?.dry_run && <span className="tag sim">Simulasi · PUBLISH_DRY_RUN</span>}
        {c?.can_publish ? <span className="tag ok">Otomatis · @{c.username} via Page {c.page_name}</span>
          : c?.via === "facebook_page" ? <span className="tag bad">Sambungan Page perlu diperbarui</span>
          : <span className="tag warn">Unggah manual · {c?.connected ? "IG tersambung tanpa izin unggah" : "IG belum tersambung"}</span>}
        {isOwner && d?.meta_enabled && <a className="btn ghost" href={`/api/integrations/meta/connect?client=${clientId}`}>{c?.via === "facebook_page" ? "Sambungkan ulang" : "Sambungkan via Facebook"}</a>}
      </span></div>
    {metaQ && <p className={metaQ === "ok" ? "tag ok" : "err"}>{{ ok: "Instagram tersambung lewat Facebook Page. Jadwal berikutnya diunggah otomatis.", noperm: "Tersambung tanpa izin instagram_content_publish. Sambungkan ulang dan centang semua izin.", nopage: "Tidak ada Facebook Page yang terhubung ke Instagram Bisnis/Kreator.", off: "META_APP_ID/META_APP_SECRET belum diisi.", cancelled: "Izin dibatalkan.", error: "Gagal menyambungkan. Coba lagi." }[metaQ] ?? ""}</p>}
    {c?.last_error && !c.can_publish && <p className="err small">Galat terakhir: {c.last_error}</p>}
    {!d?.meta_enabled && <p className="sim-note">Unggah otomatis belum aktif (isi META_APP_ID & META_APP_SECRET, lalu klien menyambungkan Instagram lewat Facebook Page). Sampai saat itu, tim mendapat notifikasi tepat di jam tayang untuk unggah manual.</p>}
    <p className="mute small">Konten yang sudah disetujui klien masuk <b>cek akhir</b> dulu (caption, file final, jam tayang). Setelah lolos, sistem mengunggah tepat di jamnya dan mencatat setiap langkah. Galat sementara dicoba lagi otomatis 2, 5, 15, 30, 60 menit; galat permanen langsung dikabarkan ke tim.</p>
    {err && <p className="err">{err}</p>}{msg && <p className="tag ok" role="status">{msg}</p>}
    {!d ? <p className="mute small">Memuat…</p> : <>
      <div className="row small" style={{ gap: 6, margin: "8px 0" }} role="tablist" aria-label="Saring status">
        {([["all", "Semua", rows.length], ["ready", "Siap cek akhir", count("ready")], ["scheduled", "Terjadwal", count("scheduled") + count("retry")], ["manual", "Unggah manual", count("manual")], ["failed", "Gagal", count("failed")], ["published", "Tayang", count("published")]] as [string, string, number][])
          .map(([k, l, n]) => <button key={k} role="tab" aria-selected={filter === k} className={`tag${filter === k ? " ok" : ""}`} onClick={() => setFilter(k)}>{l} {n}</button>)}
        {d.period_done ? <span className="tag ok">Periode {month} selesai tayang</span>
          : isOwner && <button className="btn ghost small" onClick={async () => { if (!confirm(`Tandai periode ${month} selesai? Testimoni yang diizinkan klien akan tampil di website.`)) return; try { await api(`/api/clients/${clientId}/complete-period`, "POST", { period: month }); await load(); } catch (e) { setErr((e as Error).message); } }}>Tandai periode selesai (tanpa jadwal tayang)</button>}
      </div>
      {!rows.length ? <p className="mute small">Belum ada slot di bulan ini.</p> : <div className="tbl"><table><thead><tr><th>Jam tayang (WIB)</th><th>Konten</th><th>Status</th><th /></tr></thead><tbody>
        {shown.map(({ s, st }) => <tr key={s.id}>
          <td className="small" style={{ whiteSpace: "nowrap" }}>{["scheduled", "retry", "failed", "manual"].includes(st.key)
            ? <input type="datetime-local" aria-label="Ubah jam tayang" defaultValue={wibInput(s.publish_at)} disabled={busy === s.id} style={{ width: "auto" }} onBlur={(e) => { if (e.target.value && e.target.value !== wibInput(s.publish_at)) act(s, "reschedule", { at: fromWib(e.target.value) }); }} />
            : jamWib(s.publish_at)}</td>
          <td><b>{s.title ?? FL[s.format] ?? s.format}</b><div className="small mute">{FL[s.format] ?? s.format}{s.pillar ? ` · ${s.pillar}` : ""}</div>
            {(st.key === "failed" || st.key === "retry") && s.publish_error && <div className="small err">{s.publish_error}{s.next_try_at && st.key === "retry" ? ` Berikutnya ${jamWib(s.next_try_at)}.` : ""}</div>}</td>
          <td><span className={`tag ${st.cls}`}>{st.label}</span>{s.permalink && <div className="small"><a href={s.permalink} target="_blank" rel="noopener">Lihat postingan ↗</a></div>}</td>
          <td><div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
            {st.key === "ready" && <button className="btn" onClick={() => setOpen(s.id)}>Cek akhir</button>}
            {st.key === "scheduled" && <><button className="btn ghost" onClick={() => setOpen(s.id)}>Lihat</button><button className="btn ghost" disabled={busy === s.id} onClick={() => confirm("Batalkan jadwal tayang konten ini?") && act(s, "cancel")}>Batalkan</button></>}
            {st.key === "failed" && <><button className="btn" disabled={busy === s.id} onClick={() => act(s, "retry")}>Coba lagi</button><ManualDone onDone={(link) => act(s, "manual", { permalink: link })} /></>}
            {st.key === "manual" && <><button className="btn ghost" onClick={() => navigator.clipboard.writeText(s.caption_draft).then(() => setMsg("Caption disalin"))}>Salin caption</button>
              {s.publish_media.map((m, i) => s.media_urls[m.asset_id] && <a key={m.asset_id} className="btn ghost" href={s.media_urls[m.asset_id]!} target="_blank" rel="noopener" download>File {i + 1}</a>)}
              <ManualDone onDone={(link) => act(s, "manual", { permalink: link })} /></>}
            {!!s.logs.length && <button className="btn ghost" onClick={() => setLogs(s.id)} aria-label={`Log unggahan ${s.title ?? ""}`}>Log</button>}
          </div></td></tr>)}
      </tbody></table></div>}
    </>}
    {cur && <FinalCheck slot={cur} clientId={clientId} canAuto={!!c?.can_publish} onClose={() => setOpen(null)} onDone={async (m) => { setOpen(null); setMsg(m); await load(); }} />}
    {logs && <LogDrawer slotId={logs} title={d?.slots.find((s) => s.id === logs)?.title ?? "Slot"} onClose={() => setLogs(null)} />}
  </section>;
}

function ManualDone({ onDone }: { onDone: (link: string) => void }) {
  const [open, setOpen] = useState(false), [v, setV] = useState("");
  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>Sudah diunggah manual</button>;
  return <span className="row" style={{ gap: 4 }}><input aria-label="Tautan postingan Instagram" placeholder="https://www.instagram.com/p/…" value={v} onChange={(e) => setV(e.target.value)} style={{ width: 220 }} />
    <button className="btn" disabled={!/^https:\/\/(www\.)?instagram\.com\//.test(v.trim())} onClick={() => onDone(v.trim())}>Simpan</button></span>;
}

function LogDrawer({ slotId, title, onClose }: { slotId: string; title: string; onClose: () => void }) {
  const [l, setL] = useState<(Log & { attempt: number; version: number })[] | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { api(`/api/slots/${slotId}/publish-logs`).then((j) => setL(j.logs)).catch((e) => setErr(e.message)); }, [slotId]);
  return <div className="drawer-bg" onClick={onClose}><aside className="drawer" role="dialog" aria-modal="true" aria-label="Log unggahan" onClick={(e) => e.stopPropagation()}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Log unggahan · {title}</h2><button className="btn ghost" onClick={onClose}>Tutup</button></div>
    {err && <p className="err">{err}</p>}
    {!l ? <p className="mute small">Memuat…</p> : <ol className="small" style={{ paddingLeft: 18 }}>{l.map((x, i) => <li key={i} style={{ margin: "6px 0" }}>
      <span className={`tag ${x.ok ? "ok" : "bad"}`}>{x.step}</span> <span className="mute">{new Date(x.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "medium" })} · jadwal v{x.version}{x.attempt ? ` · percobaan ${x.attempt}` : ""}</span>
      <div>{x.message}{x.code ? <span className="mute"> (kode {x.code})</span> : null}</div></li>)}</ol>}
  </aside></div>;
}

/** Gerbang 3: cek akhir sebelum tayang. Menyiapkan file final (JPEG dari desain / video final / file sendiri), caption, jam. */
function FinalCheck({ slot: s, clientId, canAuto, onClose, onDone }: { slot: Slot; clientId: string; canAuto: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const locked = s.status === "scheduled";
  const [cap, setCap] = useState(s.caption_draft), [at, setAt] = useState(wibInput(new Date(Math.max(Date.parse(s.publish_at), Date.now() + 10 * 60e3)).toISOString()));
  const [files, setFiles] = useState<File[]>([]), [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [checks, setChecks] = useState(s.final_checks);
  const [rev, setRev] = useState(false), [target, setTarget] = useState(isVideo(s.format) ? "video" : "design"), [note, setNote] = useState("");
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const frames = useMemo(() => [...s.designs].sort((a, b) => a.frame - b.frame), [s.designs]);
  const st = captionStats(cap);
  const local: { level: string; msg: string }[] = [];
  if (!files.length) {
    if (isVideo(s.format) && !s.video?.output_asset_id && !s.publish_media.some((m) => m.type === "video")) local.push({ level: "error", msg: "Belum ada video final yang disetujui. Selesaikan di panel video, atau unggah file sendiri." });
    if (!isVideo(s.format) && !frames.length && !s.publish_media.length) local.push({ level: "error", msg: "Belum ada desain untuk slot ini. Unggah file final sendiri." });
    if (frames.some((f) => f.status !== "approved")) local.push({ level: "warn", msg: "Ada desain yang belum berstatus disetujui. Pastikan ini versi yang disetujui klien." });
    if (s.format === "carousel" && frames.length && frames.length < 2) local.push({ level: "error", msg: "Carousel butuh minimal 2 slide" });
    if (!isVideo(s.format) && frames.some((f) => f.height / f.width > 1.25 + 0.01 && s.format !== "story")) local.push({ level: "error", msg: "Rasio desain lebih tinggi dari 4:5, Instagram feed akan menolak" });
  }
  if (st.chars > 2200) local.push({ level: "error", msg: `Caption ${st.chars}/2.200 karakter` });
  if (st.tags > 30) local.push({ level: "error", msg: `${st.tags} hashtag, maksimal 30` });
  if (st.mentions > 20) local.push({ level: "error", msg: `${st.mentions} mention, maksimal 20` });
  if (!canAuto) local.push({ level: "warn", msg: "Akun belum tersambung untuk unggah otomatis: tim akan diberi tahu untuk unggah manual di jam tayang" });

  async function upload(blob: Blob, name: string, mime: string): Promise<string> {
    const u = await api(`/api/clients/${clientId}/assets`, "POST", { mode: "upload-url", kind: "final", filename: name, size: blob.size, mime });
    const { error } = await supabaseBrowser().storage.from("assets").uploadToSignedUrl(u.path, u.token, blob, { contentType: mime });
    if (error) throw new Error("File gagal diunggah: " + error.message);
    return (await api(`/api/clients/${clientId}/assets`, "POST", { mode: "register", kind: "final", storage_path: u.path, label: `Siap tayang · ${s.title ?? s.format} · ${name}`, mime, size: blob.size })).id;
  }
  async function prepareMedia(): Promise<Media[]> {
    if (files.length) {
      const out: Media[] = [];
      for (const [i, f] of files.entries()) {
        const vid = f.type.startsWith("video/");
        if (!vid && !/jpe?g/i.test(f.type)) throw new Error(`${f.name}: gambar harus JPEG (Instagram tidak menerima PNG/WebP lewat API)`);
        setBusy(`Mengunggah ${i + 1}/${files.length}…`); out.push({ asset_id: await upload(f, f.name, f.type), type: vid ? "video" : "image" });
      }
      return out;
    }
    if (s.publish_media.length && locked) return s.publish_media;
    if (isVideo(s.format) && s.video?.output_asset_id) return [{ asset_id: s.video.output_asset_id, type: "video" }, ...(s.video.thumb_asset_id ? [{ asset_id: s.video.thumb_asset_id, type: "image" as const, role: "cover" as const }] : [])];
    const use = s.format === "carousel" ? frames : frames.filter((f) => f.frame === 0).slice(0, 1);
    const out: Media[] = [];
    for (const [i, f] of use.entries()) { setBusy(`Menyiapkan JPEG ${i + 1}/${use.length}…`); out.push({ asset_id: await upload(await svgToJpeg(f.svg, f.width, f.height), `slide-${f.frame + 1}.jpg`, "image/jpeg"), type: "image" }); }
    return out;
  }
  async function approve() {
    setErr(null);
    try {
      if (locked) { await api(`/api/slots/${s.id}/publish`, "POST", { action: "reschedule", at: fromWib(at) }); onDone("Jadwal diperbarui"); return; }
      const media = await prepareMedia(); setBusy("Menjadwalkan…");
      const r = await api(`/api/slots/${s.id}/final-check`, "POST", { decision: "approved", caption: cap, publish_at: fromWib(at), media });
      if (r.status === "blocked") { setChecks(r.checks); setErr("Belum lolos cek akhir. Perbaiki poin merah di bawah."); setBusy(null); return; }
      onDone(r.mode === "auto" ? `Lolos cek akhir. Diunggah otomatis ${jamWib(fromWib(at))} WIB.` : `Lolos cek akhir. Tim diingatkan untuk unggah manual ${jamWib(fromWib(at))} WIB.`);
    } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  }
  async function revise() {
    setErr(null); setBusy("Mengirim catatan…");
    try { await api(`/api/slots/${s.id}/final-check`, "POST", { decision: "revise", target, note }); onDone("Dikembalikan ke agen terkait dengan catatan Anda"); }
    catch (e) { setErr((e as Error).message); setBusy(null); }
  }
  const all = [...local, ...checks.filter((c) => !local.some((l) => l.msg === c.msg))], blocking = local.some((c) => c.level === "error");
  return <div className="drawer-bg" onClick={onClose}><aside className="drawer wide" role="dialog" aria-modal="true" aria-label="Cek akhir sebelum tayang" onClick={(e) => e.stopPropagation()}>
    <div className="row sp"><h2 style={{ margin: 0 }}>Cek akhir · {s.title ?? FL[s.format]}</h2><button className="btn ghost" onClick={onClose}>Tutup</button></div>
    <p className="mute small">Gerbang terakhir sebelum tayang. Pastikan ini versi yang disetujui klien, caption bebas typo, dan jamnya tepat.</p>
    <div className="grid split-31">
      <div>
        <h3>Yang akan tayang</h3>
        {files.length ? <p className="small">File sendiri: {files.map((f) => f.name).join(", ")} <button className="btn ghost small" onClick={() => setFiles([])}>Batal</button></p>
          : isVideo(s.format) ? (s.video?.url ? <video src={s.video.url} poster={s.video.thumb_url ?? undefined} controls style={{ width: 240, aspectRatio: "9/16", background: "#000", borderRadius: 8 }} /> : s.publish_media.length ? <p className="small mute">File final sudah dipilih sebelumnya.</p> : <p className="mute small">Belum ada video final.</p>)
          : <div className="row" style={{ gap: 8, overflowX: "auto", flexWrap: "nowrap" }}>{(s.format === "carousel" ? frames : frames.slice(0, 1)).map((f) =>
              <div key={f.id} className="ds-view" style={{ width: 200, flex: "0 0 auto", aspectRatio: `${f.width}/${f.height}` }} dangerouslySetInnerHTML={{ __html: f.svg }} aria-label={`Slide ${f.frame + 1}`} />)}</div>}
        {!locked && <label className="small" style={{ marginTop: 8 }}>Ganti dengan file final sendiri (JPEG / MP4){s.format === "carousel" ? ", urut sesuai slide" : ""}
          <input type="file" accept="image/jpeg,video/mp4" multiple={s.format === "carousel"} onChange={(e) => setFiles((Array.from(e.target.files ?? []) as File[]).slice(0, 10))} /></label>}
        <label htmlFor="fcCap">Caption final</label>
        <textarea id="fcCap" rows={9} value={cap} disabled={locked} onChange={(e) => setCap(e.target.value)} />
        <div className="small mute">{st.chars}/2.200 karakter · {st.tags}/30 hashtag · {st.mentions}/20 mention</div>
      </div>
      <div>
        <label htmlFor="fcAt">Jam tayang (WIB)</label><input id="fcAt" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        <h3>Pemeriksaan</h3>
        {!all.length ? <p className="tag ok">Semua aman</p> : <ul className="small" style={{ paddingLeft: 18 }}>{all.map((c, i) => <li key={i} className={c.level === "error" ? "err" : "mute"}>{c.msg}</li>)}</ul>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" style={{ width: "100%", marginTop: 8 }} disabled={!!busy || blocking} onClick={approve}>{busy ?? (locked ? "Simpan jam baru" : "Lolos cek akhir & jadwalkan")}</button>
        {!locked && <>
          <button className="btn ghost" style={{ width: "100%", marginTop: 8 }} onClick={() => setRev(!rev)}>Kembalikan untuk revisi</button>
          {rev && <div><label htmlFor="fcT">Bagian yang direvisi</label>
            <select id="fcT" value={target} onChange={(e) => setTarget(e.target.value)}><option value="copy">Copy / caption</option><option value="design">Desain</option><option value="video">Video</option><option value="umum">Lainnya</option></select>
            <label htmlFor="fcN">Catatan</label><textarea id="fcN" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang perlu diubah sebelum tayang?" />
            <button className="btn" style={{ marginTop: 8 }} disabled={!!busy || note.trim().length < 3} onClick={revise}>Kirim ke agen</button></div>}
        </>}
      </div>
    </div>
  </aside></div>;
}
