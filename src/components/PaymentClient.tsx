"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
async function api(url: string, method: string, data?: unknown) { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data ? JSON.stringify(data) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Something went wrong"); return j; }
/** Klien: unggah bukti bayar (opsional) lalu "Saya sudah bayar". */
export function ClaimPayment({ paymentId, clientId }: { paymentId: string; clientId: string }) {
  const [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), router = useRouter();
  async function go() {
    setBusy(true); setErr(null);
    try {
      let proof: string | null = null;
      if (file) {
        const u = await api(`/api/clients/${clientId}/assets`, "POST", { mode: "upload-url", kind: "proof", filename: file.name, size: file.size, mime: file.type });
        const { error } = await supabaseBrowser().storage.from("assets").uploadToSignedUrl(u.path, u.token, file, { contentType: file.type });
        if (error) throw new Error("Proof upload failed: " + error.message);
        proof = (await api(`/api/clients/${clientId}/assets`, "POST", { mode: "register", kind: "proof", storage_path: u.path, label: `Payment proof · ${file.name}`, mime: file.type, size: file.size })).id;
      }
      await api(`/api/payments/${paymentId}/claim`, "POST", { proof_asset_id: proof });
      router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return <div>
    <label htmlFor="proof">Transfer proof (photo/screenshot, recommended)</label>
    <input id="proof" type="file" accept="image/*,application/pdf" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErr(null); }} />
    <button className="btn" style={{ marginTop: 12 }} disabled={busy} onClick={go}>{busy ? "Sending…" : "I have paid"}</button>
    {err && <div className="err">{err}</div>}
  </div>;
}
/** Owner: tandai lunas / tolak (alasan wajib). */
/** Owner mengonfirmasi transfer manual. Nominal terisi dari bacaan AI atas bukti (bila ada) atau nominal tagihan. */
export function DecidePayment({ id, expected, read }: { id: string; expected?: number; read?: { engine?: string; amount?: number | null; bank?: string | null; date?: string | null; confidence?: number | null; note?: string | null } | null }) {
  const [note, setNote] = useState(""), [rej, setRej] = useState(false), [amt, setAmt] = useState(String(read?.amount ?? expected ?? "")), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), router = useRouter();
  const go = async (paid: boolean) => { setBusy(true); setErr(null); try { await api(`/api/payments/${id}/decision`, "POST", { paid, note, amount: paid ? Number(amt) : undefined }); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const diff = expected && Number(amt) ? Number(amt) - expected : 0;
  return <div>
    {read && read.engine !== "none" && <p className="small" style={{ margin: "0 0 6px" }}>Dibaca AI: <b>{read.amount != null ? "Rp" + Number(read.amount).toLocaleString("id-ID") : "nominal tidak terbaca"}</b>{read.bank ? ` · ${read.bank}` : ""}{read.date ? ` · ${read.date}` : ""}{read.confidence != null ? ` · yakin ${Math.round(read.confidence * 100)}%` : ""}</p>}
    {read?.engine === "none" && <p className="small mute" style={{ margin: "0 0 6px" }}>AI nonaktif: cek nominal di bukti secara manual.</p>}
    <div className="row" style={{ gap: 6 }}><label className="small" htmlFor={`amt-${id}`}>Nominal masuk</label><input id={`amt-${id}`} type="number" value={amt} onChange={(e) => setAmt(e.target.value)} style={{ width: 140 }} />
      {diff !== 0 && <span className={`tag ${diff < 0 ? "bad" : "warn"}`}>{diff < 0 ? "Kurang" : "Lebih"} Rp{Math.abs(diff).toLocaleString("id-ID")}</span>}</div>
    <div className="row" style={{ marginTop: 6 }}><button className="btn" disabled={busy || !(Number(amt) > 0)} onClick={() => go(true)}>Konfirmasi masuk</button><button className="btn ghost" disabled={busy} onClick={() => setRej(!rej)}>Tolak</button></div>
    {rej && <div style={{ marginTop: 8 }}><input value={note} onChange={(e) => { setNote(e.target.value); setErr(null); }} placeholder="Alasan, mis. nominal belum masuk di mutasi" /><button className="btn ghost" style={{ marginTop: 6 }} disabled={busy || note.trim().length < 3} onClick={() => go(false)}>Kirim penolakan</button></div>}
    {err && <div className="err">{err}</div>}
  </div>;
}
/** Owner: unggah/ganti QRIS + info rekening. File langsung ke bucket privat (policy owner). */
export function PaymentSettings({ initial, qrisUrl }: { initial: { qris_path: string | null; bank_text: string; note: string }; qrisUrl: string | null }) {
  const [v, setV] = useState(initial), [preview, setPreview] = useState(qrisUrl), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  async function upload(f: File) {
    setErr(null); setBusy(true);
    const path = `agency/qris/${Date.now()}-${f.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-60)}`;
    const { error } = await supabaseBrowser().storage.from("assets").upload(path, f, { contentType: f.type, upsert: false });
    if (error) setErr("Gagal mengunggah: " + error.message); else { setV({ ...v, qris_path: path }); setPreview(URL.createObjectURL(f)); setMsg("Gambar siap. Tekan Simpan."); }
    setBusy(false);
  }
  async function save() { setBusy(true); setErr(null); try { await api("/api/settings", "PUT", { key: "payment", value: v }); setMsg("Tersimpan. Halaman pembayaran klien langsung memakai pengaturan ini."); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  return <div className="grid g2">
    <div className="card"><h3>Gambar QRIS</h3>
      {preview ? <img src={preview} alt="QRIS" style={{ maxWidth: 240, background: "#fff", borderRadius: 8, padding: 8 }} /> : <p className="mute">Belum ada. Klien melihat tulisan “QRIS coming soon”.</p>}
      <div className="row" style={{ marginTop: 10 }}><label className="btn ghost" style={{ margin: 0 }}>{preview ? "Ganti QRIS" : "Unggah QRIS"}<input type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></label>
        {v.qris_path && <button className="btn ghost" onClick={() => { setV({ ...v, qris_path: null }); setPreview(null); setMsg("QRIS dikosongkan. Tekan Simpan."); }}>Kosongkan</button>}</div></div>
    <div className="card"><h3>Info pembayaran lain</h3>
      <label htmlFor="bank">Rekening transfer (opsional)</label><textarea id="bank" rows={3} value={v.bank_text} onChange={(e) => setV({ ...v, bank_text: e.target.value })} placeholder="BCA 123xxxxx a.n. …" />
      <label htmlFor="note">Catatan untuk klien</label><textarea id="note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></div>
    <div style={{ gridColumn: "1/-1" }}>{err && <p className="err">{err}</p>}{msg && <p className="tag ok">{msg}</p>}<div><button className="btn" disabled={busy} onClick={save}>Simpan</button></div></div>
  </div>;
}
