"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function RetryJob({ id }: { id: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), router = useRouter();
  return <span><button className="btn ghost" style={{ padding: "4px 10px" }} disabled={busy} onClick={async () => { setBusy(true); const r = await fetch(`/api/jobs/${id}/retry`, { method: "POST" }); if (!r.ok) setErr((await r.json()).error); setBusy(false); router.refresh(); }}>Ulangi</button>{err && <span className="err"> {err}</span>}</span>;
}
export function RoleSelect({ id, role, active, self }: { id: string; role: string; active: boolean; self: boolean }) {
  const [v, setV] = useState(role), [a, setA] = useState(active), [err, setErr] = useState<string | null>(null), router = useRouter();
  async function save(nr: string, na: boolean) { setErr(null); const r = await fetch(`/api/admin/users/${id}/role`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: nr, active: na }) }); if (!r.ok) { setErr((await r.json()).error); setV(role); setA(active); } else router.refresh(); }
  return <span className="row"><select aria-label="Peran" value={v} disabled={self} onChange={(e) => { setV(e.target.value); save(e.target.value, a); }} style={{ width: "auto", padding: "4px 8px" }}><option value="owner">Owner</option><option value="tim">Tim</option><option value="klien">Klien</option></select>
    <label className="small" style={{ margin: 0, fontWeight: 400 }}><input type="checkbox" style={{ width: "auto" }} checked={a} disabled={self} onChange={(e) => { setA(e.target.checked); save(v, e.target.checked); }} /> aktif</label>{err && <span className="err">{err}</span>}</span>;
}
