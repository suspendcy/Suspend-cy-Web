"use client";
import { useState } from "react";
/** Pratinjau safe zone: area merah = tertutup UI aplikasi, area bergaris = tempat aman untuk teks & logo. */
const n = (s: string) => Math.max(0, Math.min(50, parseFloat(String(s ?? "").replace(",", ".")) || 0));
export function SafeZonePreview({ rows }: { rows: Record<string, string>[] }) {
  const [i, setI] = useState(0); const r = rows[Math.min(i, rows.length - 1)];
  if (!r) return null;
  const [w, h] = (r.size?.match(/(\d+)\s*[×x]\s*(\d+)/) ?? [, "1080", "1920"]).slice(1).map(Number);
  const W = 180, H = Math.round((W * h) / w), t = n(r.top), b = n(r.bottom), l = n(r.left), rt = n(r.right);
  return <div className="hs-sz">
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Safe zone ${r.platform}: atas ${r.top}, bawah ${r.bottom}, kiri ${r.left}, kanan ${r.right}`}>
      <rect width={W} height={H} rx="10" fill="#1d2f5c" />
      <rect y="0" width={W} height={(H * t) / 100} fill="#c0392b" opacity=".55" />
      <rect y={H - (H * b) / 100} width={W} height={(H * b) / 100} fill="#c0392b" opacity=".55" />
      <rect x="0" width={(W * l) / 100} height={H} fill="#c0392b" opacity=".35" />
      <rect x={W - (W * rt) / 100} width={(W * rt) / 100} height={H} fill="#c0392b" opacity=".35" />
      <rect x={(W * l) / 100} y={(H * t) / 100} width={W - (W * (l + rt)) / 100} height={H - (H * (t + b)) / 100} fill="none" stroke="#6FA8DC" strokeDasharray="4 3" strokeWidth="1.5" />
      <text x={W / 2} y={(H * t) / 100 + (H - (H * (t + b)) / 100) / 2} fill="#EEF2FA" fontSize="11" textAnchor="middle">area aman</text>
    </svg>
    <div><label htmlFor="szSel" className="small">Pratinjau</label>
      <select id="szSel" value={i} onChange={(e) => setI(Number(e.target.value))} style={{ width: "auto" }}>{rows.map((x, j) => <option key={j} value={j}>{x.platform || `Baris ${j + 1}`}</option>)}</select>
      <p className="hint">Merah = tertutup UI aplikasi (nama akun, caption, tombol). Taruh hook, teks penting, dan logo di dalam garis putus-putus.</p></div>
  </div>;
}
