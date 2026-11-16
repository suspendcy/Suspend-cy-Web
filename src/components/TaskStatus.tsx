"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TASK_LABEL } from "@/lib/format";
const OWNER = ["todo", "doing", "qc", "client", "rev", "done"], TEAM: Record<string, string[]> = { todo: ["doing"], doing: ["qc"], rev: ["doing", "qc"] };
export function TaskStatus({ id, status, role }: { id: string; status: string; role: string }) {
  const [s, setS] = useState(status), [err, setErr] = useState<string | null>(null), router = useRouter();
  const opts = role === "owner" ? OWNER : [status, ...(TEAM[status] ?? [])];
  async function change(v: string) {
    const prev = s; setS(v); setErr(null);
    const r = await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: v }) });
    if (!r.ok) { setS(prev); setErr((await r.json().catch(() => ({}))).error ?? "Gagal"); } else router.refresh();
  }
  return <span><select aria-label="Status tugas" value={s} disabled={opts.length < 2} onChange={(e) => change(e.target.value)} style={{ width: "auto", padding: "4px 8px" }}>{opts.map((o) => <option key={o} value={o}>{TASK_LABEL[o]}</option>)}</select>{err && <div className="err">{err}</div>}</span>;
}
