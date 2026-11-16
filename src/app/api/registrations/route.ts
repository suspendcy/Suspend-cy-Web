import { supabaseServer } from "@/lib/supabase/server";
import { route, must, body } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { validateRegistration, type Registration } from "@/lib/validation";
import { kickJobs } from "@/lib/orchestrator/kick";
/** POST /api/registrations — formulir pendaftaran publik (tanpa login). Memicu event registration.submitted. */
export const POST = route(async (req: Request) => {
  const r = await body<Partial<Registration>>(req);
  const errs = validateRegistration(r, 4);
  if (Object.keys(errs).length) throw Object.assign(new HttpError(400, "Some fields need attention"), { fields: errs });
  const payload = { ...r, whatsapp: String(r.whatsapp).replace(/\D/g, ""), email: String(r.email).trim().toLowerCase(), submitted_ua: req.headers.get("user-agent")?.slice(0, 200) };
  const out = must(await supabaseServer().rpc("submit_registration", { p: payload })) as { ref: string; id: string };
  await kickJobs(); // email konfirmasi & notifikasi owner langsung jalan; cron sebagai cadangan
  return { ref: out.ref, id: out.id };
});
