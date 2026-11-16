"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
export function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = useState(""), [state, setState] = useState<"idle" | "busy" | "sent">("idle"), [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setState("busy");
    const n = next && next.startsWith("/") ? next : "";
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/callback${n ? `?next=${encodeURIComponent(n)}` : ""}` } });
    if (error) { setErr(error.message); setState("idle"); } else setState("sent");
  }
  if (state === "sent") return <div className="card"><b>Check your email.</b><p className="mute small">A sign-in link has been sent to {email}. It is valid for about 1 hour.</p></div>;
  return <form className="card" onSubmit={go}>
    <label htmlFor="email">Email</label><input id="email" type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} autoComplete="email" />
    {err && <div className="err">{err}</div>}
    <button className="btn" style={{ marginTop: 16, width: "100%", justifyContent: "center" }} disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send sign-in link"}</button>
    <p className="hint">Clients: use the same email you registered with and your project will be linked automatically.</p>
  </form>;
}
