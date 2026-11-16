import type { Handler, Ctx } from "./types";
import { gcalEnabled, upsertGoogleEvent, deleteGoogleEvent, buildIcs } from "@/lib/calendar";
import { runIntake } from "@/lib/agents/intake";
import { resolveAndSave } from "@/lib/agents/resolve";
import { refreshInstagram } from "@/lib/integrations/instagram";
import { runStrategy, runCopy, defaultPeriod } from "@/lib/agents/content";
import { runDesign, runDesignBatch } from "@/lib/design/agent";
import { aiEnabled, callLlmJson } from "@/lib/agents/llm";
import { publishSlot } from "@/lib/publish/runner";
/**
 * Handler job orchestrator. Setiap handler harus IDEMPOTEN (aman dijalankan ulang saat retry).
 * Error yang dilempar → fail_job() → dicoba lagi dengan jeda bertambah; habis jatah → "dead" (bisa diulang owner).
 * Belum ada logika AI di tahap ini; job AI nanti mencatat setiap panggilan ke tabel ai_runs.
 */
const STEPS_LEAD = [
  { step: 0, title: "Lead masuk: hubungi PIC maksimal 2 jam kerja", role: "ae", days: 0 },
  { step: 1, title: "Sesi discovery / pitching", role: "ae", days: 2 },
  { step: 2, title: "Proposal & penawaran harga", role: "ae", days: 4 },
  { step: 3, title: "Deal, SPK & DP", role: "ae", days: 6 }
];
const addDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function q<T = any>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data, error } = await p; if (error) throw new Error(error.message); return data;
}
async function contactOf(ctx: Ctx, clientId: string) {
  return q<{ pic_name: string; email: string; whatsapp: string } | null>(ctx.db.from("client_contacts").select("pic_name,email,whatsapp").eq("client_id", clientId).maybeSingle());
}

export const handlers: Record<string, Handler> = {
  async send_registration_ack(job, ctx) {
    const reg = await q<{ payload: Record<string, string>; ref: string }>(ctx.db.from("registrations").select("payload,ref").eq("id", job.payload.registration_id).single());
    const p = reg.payload, path = p.intake_path === "footage" ? "We will review your files and brief, then share a time and cost estimate." : `We will contact you via WhatsApp to confirm your ${p.intake_path === "offline" ? "in-person" : "online"} pitching session.`;
    return ctx.mail({ to: p.email, idempotencyKey: `ack-${job.payload.registration_id}`, subject: `We have received your registration for ${p.brand} (${reg.ref})`,
      text: `Hi ${p.pic_name},\n\nThank you for registering. Your registration number is ${reg.ref}.\n\n${path}\n\nFinal files will be sent to this email address, so please make sure it stays active.\n\nWarm regards,\nSuspend-cy` });
  },
  async notify_owner_new_lead(job, ctx) {
    const owners = await q<{ email: string }[]>(ctx.db.from("profiles").select("email").eq("role", "owner").eq("active", true));
    await Promise.all(owners.map((o) => ctx.mail({ to: o.email, idempotencyKey: `lead-${job.payload.registration_id}-${o.email}`, subject: `Lead baru: ${job.payload.ref}`, text: `Ada pendaftaran baru (${job.payload.ref}). Buka ${ctx.site}/dashboard/klien` })));
    return { notified: owners.length };
  },
  async import_registration(job, ctx) {
    const id = await q<string>(ctx.db.rpc("import_registration", { p_id: job.payload.registration_id }));
    await ctx.log("pendaftaran menjadi klien (lead)", { client_id: id });
    return { client_id: id };
  },
  async create_lead_tasks(job, ctx) {
    const cid = job.client_id!; const existing = await q<{ step: number }[]>(ctx.db.from("tasks").select("step").eq("client_id", cid).lte("step", 3));
    const have = new Set(existing.map((t) => t.step));
    const path = String(job.payload.intake_path ?? "");
    const rows = STEPS_LEAD.filter((s) => !have.has(s.step)).map((s) => ({ client_id: cid, title: s.step === 1 && path === "footage" ? "Cek footage & brief (tanpa pitching)" : s.title, step: s.step, role: s.role, due: addDays(s.days), status: "todo", auto: true }));
    if (rows.length) await q(ctx.db.from("tasks").insert(rows));
    return { created: rows.length };
  },
  async request_brand_kit(job, ctx) {
    const c = await contactOf(ctx, job.client_id!); if (!c) return { skipped: "kontak belum ada" };
    return ctx.mail({ to: c.email, idempotencyKey: `bk-${job.client_id}`, subject: "Complete your Brand Kit (5 minutes)",
      text: `Hi ${c.pic_name},\n\nSo our content drafts feel truly like your brand, please complete your Brand Kit: logo, colours, design/video references, and feed colour tone.\n\n${ctx.site}/portal/${job.client_id}/brand-kit\n\nYou can skip parts of it and continue at any time.\n\nSuspend-cy` });
  },
  async refresh_previews(job, ctx) { await ctx.log("Brand Kit berubah: pratinjau akan dibuat ulang (generator di tahap berikutnya)", job.payload); return { queued: false, reason: "AI belum aktif di Tahap 1" }; },
  async log_progress(job, ctx) { await ctx.log("tugas selesai", job.payload); return null; },
  async advance_workflow(job, ctx) {
    // Tahap 1: aturan dasar. Tahap berikutnya memindahkan seluruh alur 16 langkah dari prototipe.
    const step = Number(job.payload.step ?? -1);
    if (step === 3) { await q(ctx.db.from("clients").update({ status: "onboarding" }).eq("id", job.client_id).eq("status", "lead")); return { status: "onboarding" }; }
    if (step === 6) { await q(ctx.db.from("clients").update({ status: "active" }).eq("id", job.client_id).in("status", ["lead", "onboarding"])); return { status: "active" }; }
    return { noop: true };
  },
  async create_revision_task(job, ctx) {
    const key = `rev-${job.payload.gate_id}`;
    const dup = await q<{ id: string }[]>(ctx.db.from("tasks").select("id").eq("client_id", job.client_id).like("brief", `%[ref:${key}]%`));
    if (dup.length) return { duplicate: true };
    await q(ctx.db.from("tasks").insert({ client_id: job.client_id, title: `Revisi (${job.payload.target_type}) ronde ${job.payload.round}`, role: "gd", status: "rev", due: addDays(2), brief: `Catatan klien: ${job.payload.note ?? "-"}\n\n[ref:${key}]`, auto: true }));
    return { created: 1 };
  },
  /** Invoice lunas → tautan unduh bertanda tangan (7 hari) untuk semua file final, dikirim ke email pendaftar. Sebelum lunas, klien tidak bisa membaca folder final (policy storage). */
  async release_final_files(job, ctx) {
    const cid = job.client_id!; const c = await contactOf(ctx, cid); if (!c) return { skipped: "kontak belum ada" };
    const inv = await q<{ status: string } | null>(ctx.db.from("invoices").select("status").eq("id", job.payload.invoice_id).maybeSingle());
    if (inv?.status !== "paid") return { skipped: "invoice belum lunas" };
    const files = await q<{ id: string; label: string | null; storage_path: string | null; url: string | null }[]>(ctx.db.from("assets").select("id,label,storage_path,url").eq("client_id", cid).eq("kind", "final"));
    if (!files.length) { await ctx.log("belum ada file final; tim mengunggah dulu lalu job ini diulang dari Pengaturan → Otomasi", null, "warn"); return { files: 0 }; }
    if (!ctx.db.storage) throw new Error("storage tidak tersedia di worker");
    const DAYS = 7, links: string[] = [];
    for (const f of files) {
      if (f.url) { links.push(`- ${f.label ?? "File"}: ${f.url}`); continue; }
      const { data, error } = await ctx.db.storage.from("assets").createSignedUrl(f.storage_path!, DAYS * 86400, { download: true });
      if (error || !data) throw new Error(`gagal membuat tautan untuk ${f.label ?? f.id}`);
      links.push(`- ${f.label ?? "File"}: ${data.signedUrl}`);
    }
    await ctx.mail({ to: c.email, idempotencyKey: `final-${job.payload.invoice_id}`, subject: "Your final files are ready to download",
      text: `Hi ${c.pic_name},\n\nThank you, we have received your payment. Here are the final files for your project:\n\n${links.join("\n")}\n\nThese links are valid for ${DAYS} days. The same files are also available in your portal: ${ctx.site}/portal/${cid}\n\nIt has been a pleasure working with you.\nSuspend-cy` });
    return { files: files.length, expires_days: DAYS };
  },
  async send_receipt(job, ctx) {
    const c = await contactOf(ctx, job.client_id!); if (!c) return { skipped: "kontak belum ada" };
    const no = String(job.payload.number ?? "");
    await ctx.wa({ clientId: job.client_id, to: c.whatsapp, purpose: "receipt", key: `wa-rcpt-${job.payload.invoice_id}`,
      body: `Hi ${c.pic_name}, we have received payment for invoice ${no}. Thank you very much! Your final files are being sent to ${c.email} and are also available in the portal: ${ctx.site}/portal/${job.client_id}` });
    return ctx.mail({ to: c.email, idempotencyKey: `rcpt-${job.payload.invoice_id}`, subject: `Payment received for ${no}`, text: `Hi ${c.pic_name},\n\nThank you, we have received payment for invoice ${no}.\n\nSuspend-cy` });
  },
  /** Klien baru → pesan sapaan WA disiapkan (tim tinggal menekan Kirim). */
  async wa_welcome(job, ctx) {
    const c = await contactOf(ctx, job.client_id!); if (!c) return { skipped: "kontak belum ada" };
    const cl = await q<{ name: string; intake_path: string | null }>(ctx.db.from("clients").select("name,intake_path").eq("id", job.client_id).single());
    const next = cl.intake_path === "footage" ? "We are reviewing the files and brief you sent and will share a time and cost estimate shortly." : `May we help schedule your ${cl.intake_path === "offline" ? "in-person" : "online"} pitching session? Which day and time work best for you?`;
    return ctx.wa({ clientId: job.client_id, to: c.whatsapp, purpose: "welcome", key: `wa-welcome-${job.client_id}`,
      body: `Hi ${c.pic_name}, this is Suspend-cy. Thank you for registering ${cl.name}! ${next}` });
  },
  /** Klien menekan "Saya sudah bayar" → owner dikabari lewat email untuk cek mutasi & tandai lunas. */
  async notify_owner_payment(job, ctx) {
    const p = await q<{ amount: number; invoices: { number: string } | { number: string }[] }>(ctx.db.from("payments").select("amount,invoices(number)").eq("id", job.payload.payment_id).single());
    const inv = Array.isArray(p.invoices) ? p.invoices[0] : p.invoices;
    const owners = await q<{ email: string }[]>(ctx.db.from("profiles").select("email").eq("role", "owner").eq("active", true));
    await Promise.all(owners.map((o) => ctx.mail({ to: o.email, idempotencyKey: `claim-${job.payload.payment_id}-${o.email}`, subject: `Konfirmasi pembayaran ${inv?.number ?? ""}`,
      text: `Klien menyatakan sudah membayar ${inv?.number ?? ""} sebesar Rp${Number(p.amount).toLocaleString("id-ID")}.\nCek mutasi, lalu tandai lunas di ${ctx.site}/dashboard/keuangan` })));
    return { notified: owners.length };
  },
  /** Jadwal meeting dibuat/diubah → Google Calendar + Meet (bila diatur) atau .ics, email ke klien, WA pengingat. */
  async schedule_meeting(job, ctx) {
    const m = await q<{ id: string; client_id: string; title: string; mode: string; starts_at: string; ends_at: string; location: string | null; meet_url: string | null; calendar_event_id: string | null; status: string }>(
      ctx.db.from("meetings").select("*").eq("id", job.payload.meeting_id).single());
    if (m.status !== "scheduled") return { skipped: m.status };
    const c = await contactOf(ctx, m.client_id); const cl = await q<{ name: string }>(ctx.db.from("clients").select("name").eq("id", m.client_id).single());
    const title = `${m.title} · ${cl.name} × Suspend-cy`, start = new Date(m.starts_at), end = new Date(m.ends_at);
    const team = (process.env.CALENDAR_TEAM_EMAILS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    let meetUrl = m.meet_url;
    if (gcalEnabled()) {
      const ev = await upsertGoogleEvent({ uid: m.id, title, description: `Portal klien: ${ctx.site}/portal/${m.client_id}`, start, end, location: m.mode === "offline" ? m.location : null, meet: m.mode === "online" && !m.meet_url, attendees: team }, m.calendar_event_id);
      meetUrl = m.meet_url ?? ev.meetUrl;
      await q(ctx.db.from("meetings").update({ calendar_event_id: ev.id, meet_url: meetUrl }).eq("id", m.id));
      await ctx.log("acara Google Calendar disimpan", { id: ev.id, meet: !!ev.meetUrl });
    }
    if (!c) return { calendar: gcalEnabled(), email: false };
    const when = start.toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";
    const where = m.mode === "online" ? (meetUrl ? `Meeting link: ${meetUrl}` : "We will send the meeting link before the session.") : `Location: ${m.location ?? "to be confirmed"}`;
    const v = Number(job.payload.v ?? 0), resched = v > 0;
    const ics = buildIcs({ uid: m.id, title, description: `${where}\nPortal: ${ctx.site}/portal/${m.client_id}`, start, end, location: m.mode === "online" ? meetUrl : m.location, sequence: resched ? Math.floor(v / 60) % 2_000_000_000 : 0 });
    await ctx.wa({ clientId: m.client_id, to: c.whatsapp, purpose: "meeting", key: `wa-meet-${m.id}-${v}`,
      body: `Hi ${c.pic_name}, ${resched ? "our meeting has been moved to" : "our " + m.title + " is scheduled for"} ${when}. ${where} See you then!` });
    return ctx.mail({ to: c.email, idempotencyKey: `meet-${m.id}-${v}`, subject: `${resched ? "Rescheduled" : "Confirmed"}: ${m.title}, ${when}`,
      text: `Hi ${c.pic_name},\n\n${m.title} for ${cl.name} ${resched ? "has been moved to" : "is scheduled for"} ${when}.\n${where}\n\nThe invitation file is attached; just click it to add the meeting to your calendar. If you need to reschedule, simply reply to this email.\n\nSee you soon,\nSuspend-cy`,
      attachments: [{ filename: "undangan.ics", content: ics, contentType: "text/calendar; charset=utf-8; method=PUBLISH" }] });
  },
  async cancel_meeting(job, ctx) {
    const m = await q<{ id: string; client_id: string; title: string; starts_at: string; ends_at: string; calendar_event_id: string | null }>(ctx.db.from("meetings").select("id,client_id,title,starts_at,ends_at,calendar_event_id").eq("id", job.payload.meeting_id).single());
    if (m.calendar_event_id && gcalEnabled()) await deleteGoogleEvent(m.calendar_event_id);
    const c = await contactOf(ctx, m.client_id); if (!c) return { cancelled: true };
    const ics = buildIcs({ uid: m.id, title: m.title, description: "Dibatalkan", start: new Date(m.starts_at), end: new Date(m.ends_at), cancel: true, sequence: 1_999_999_999 });
    return ctx.mail({ to: c.email, idempotencyKey: `meet-cancel-${m.id}`, subject: `${m.title} cancelled`,
      text: `Hi ${c.pic_name},\n\n${m.title} on ${new Date(m.starts_at).toLocaleString("en-GB", { timeZone: "Asia/Jakarta" })} WIB has been cancelled. We will contact you to arrange a new time.\n\nSuspend-cy`,
      attachments: [{ filename: "batal.ics", content: ics, contentType: "text/calendar; charset=utf-8; method=CANCEL" }] });
  },
  /** Agent Intake: form + brand kit + IG → brand_profile. Selesai → intake.completed → Style Resolver. */
  async run_intake(job, ctx) {
    const cid = job.client_id!;
    // gabungkan pemicu beruntun: kalau masih ada run_intake lain yang antre untuk klien ini, biarkan yang terakhir yang jalan
    const later = await q<{ id: string }[]>(ctx.db.from("jobs").select("id").eq("type", "run_intake").eq("client_id", cid).eq("status", "queued").neq("id", job.id).limit(1));
    if (later.length && job.payload.by == null) return { skipped: "digabung dengan pemicu berikutnya" };
    if (job.payload.source === "ig" || job.payload.refresh_ig) { try { await refreshInstagram(ctx.db, cid); } catch (e) { await ctx.log("Instagram belum bisa dibaca: " + (e as Error).message, null, "warn"); } }
    const r = await runIntake(ctx.db, cid, job.id);
    await ctx.log(`Intake selesai (${r.engine}); perlu dicek: ${r.needs_review.join(", ") || "-"}`, r);
    await q(ctx.db.rpc("emit_event", { p_type: "intake.completed", p_client: cid, p_payload: { engine: r.engine } }));
    return r;
  },
  /** Style Resolver: House Style + brand_profile + referensi → Creative Spec (versi baru bila berubah). */
  async resolve_style(job, ctx) {
    const r = await resolveAndSave(ctx.db, job.client_id!);
    await ctx.log(r.changed ? `Creative Spec v${r.version} tersusun` : "Creative Spec tidak berubah", r);
    return r;
  },
  /** House Style baru terbit → susun ulang spec semua klien aktif (overrides manual dipertahankan). */
  async resolve_style_all(_job, ctx) {
    const cs = await q<{ id: string }[]>(ctx.db.from("clients").select("id").in("status", ["lead", "onboarding", "active", "paused"]).limit(500));
    let changed = 0; for (const c of cs) { const r = await resolveAndSave(ctx.db, c.id, { notes: "House Style baru terbit" }); if (r.changed) changed++; }
    return { clients: cs.length, changed };
  },
  /** Agent Strategi. Otomatis setelah spec baru (hanya bila periode belum punya strategi); manual lewat strategy.requested. */
  async plan_strategy(job, ctx) {
    const cid = job.client_id!, period = String(job.payload.period ?? defaultPeriod());
    if (job.payload.period == null) { // pemicu otomatis spec.resolved: jangan timpa strategi yang ada
      const ex = await q<{ id: string }[]>(ctx.db.from("strategies").select("id").eq("client_id", cid).eq("period", period).limit(1));
      if (ex.length) return { skipped: "strategi periode ini sudah ada" };
    }
    const r = await runStrategy(ctx.db, cid, period, { jobId: job.id, force: job.payload.strategy_id != null, note: (job.payload.note as string) ?? null });
    await ctx.log("Agent Strategi", r); return r;
  },
  /** Strategi disetujui → minta Copywriter untuk setiap slot yang belum punya copy (satu job per slot, aman di-retry). */
  async write_copy_batch(job, ctx) {
    const slots = await q<{ id: string }[]>(ctx.db.from("content_calendar").select("id").eq("strategy_id", job.payload.strategy_id).in("copy_status", ["none"]).order("publish_at").limit(60));
    for (const s of slots) await q(ctx.db.rpc("emit_event", { p_type: "copy.requested", p_client: job.client_id, p_payload: { slot_id: s.id, batch: job.payload.strategy_id } }));
    return { queued: slots.length };
  },
  async write_copy(job, ctx) {
    const sid = String(job.payload.slot_id);
    const r = await runCopy(ctx.db, sid, { note: (job.payload.note as string) ?? null, jobId: job.id });
    await ctx.log("Agent Copywriter", r);
    // draf desain pertama dari draf copy → feed mockup pitching bisa disiapkan lebih awal
    const has = await q<{ id: string }[]>(ctx.db.from("designs").select("id").eq("slot_id", sid).limit(1));
    if (!has.length) { try { await runDesign(ctx.db, sid); } catch (e) { await ctx.log("Agent Desain dilewati: " + (e as Error).message, null, "warn"); } }
    return r;
  },
  /** Agent Desain: copy disetujui (versi baru dari copy final) atau desain diminta revisi (catatan ikut). */
  async render_design(job, ctx) {
    const r = await runDesign(ctx.db, String(job.payload.slot_id), { note: (job.payload.note as string) ?? null });
    await ctx.log("Agent Desain", r); return r;
  },
  /** Penyapu: slot yang sudah punya copy tapi belum punya desain. */
  async render_design_batch(job, ctx) {
    const r = await runDesignBatch(ctx.db, job.client_id!); await ctx.log("Agent Desain (batch)", r); return r;
  },
  /** Pitching terjadwal → cek kesiapan feed mockup & mockup 3D. Belum siap: render yang bisa, buat tugas H-1, kabari owner. */
  async pitch_prep(job, ctx) {
    const m = await q<{ id: string; client_id: string; starts_at: string; title: string }>(ctx.db.from("meetings").select("id,client_id,starts_at,title").eq("id", job.payload.meeting_id).single());
    let rd = await q<{ ready: boolean; feed: { needed: number; designed: number; required: boolean }; mockup3d: { required: boolean; done: number } }>(ctx.db.rpc("pitch_readiness", { p_client: m.client_id }));
    if (rd.ready) return { ready: true };
    if (rd.feed.required) { await runDesignBatch(ctx.db, m.client_id); rd = await q(ctx.db.rpc("pitch_readiness", { p_client: m.client_id })); if (rd.ready) return { ready: true, rendered: true }; }
    const due = new Date(new Date(m.starts_at).getTime() - 864e5 + 7 * 3600e3).toISOString().slice(0, 10), title = "Siapkan desain, feed mockup & mockup 3D untuk pitching";
    const ex = await q<{ id: string }[]>(ctx.db.from("tasks").select("id").eq("client_id", m.client_id).eq("title", title).neq("status", "done").limit(1));
    const brief = [rd.feed.required ? `Feed mockup: ${rd.feed.designed}/${rd.feed.needed} slot sudah ada desain (cek & rapikan).` : "", rd.mockup3d.required ? `Mockup 3D: ${rd.mockup3d.done} siap (minimal 1).` : "", `Pitching: ${new Date(m.starts_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.`].filter(Boolean).join("\n");
    if (!ex.length) await q(ctx.db.from("tasks").insert({ client_id: m.client_id, title, step: 1, role: "gd", due, brief, auto: true }));
    const owners = await q<{ email: string }[]>(ctx.db.from("profiles").select("email").eq("role", "owner").eq("active", true));
    await Promise.all(owners.map((o) => ctx.mail({ to: o.email, idempotencyKey: `pitchprep-${m.id}-${o.email}`, subject: `Pitching belum siap: ${m.title}`, text: `${brief}\n\nBuka ${ctx.site}/dashboard/klien/${m.client_id} untuk menyiapkan.` })));
    return { ready: false, task: !ex.length, due };
  },
  /** Klien menyetujui feed (Gerbang 2) → invoice otomatis periode itu (paket bulanan) atau proyek. */
  async auto_invoice(job, ctx) {
    if (job.payload.target_type !== "feed") return { skipped: "bukan persetujuan feed" };
    const g = await q<{ period: string | null }>(ctx.db.from("review_gates").select("period").eq("id", job.payload.gate_id).single());
    const period = g.period ?? new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
    const id = await q<string | null>(ctx.db.rpc("auto_invoice", { p_client: job.client_id, p_period: period, p_reason: `Klien menyetujui feed ${period}` }));
    return { invoice_id: id };
  },
  /** Invoice terbit → jadwalkan pengingat (bawaan H-3, jatuh tempo, H+3, H+7) sebagai job tertunda. */
  async schedule_reminders(job, ctx) {
    const inv = await q<{ id: string; due_on: string | null; status: string }>(ctx.db.from("invoices").select("id,due_on,status").eq("id", job.payload.invoice_id).single());
    if (!inv.due_on || inv.status !== "issued") return { skipped: "tanpa jatuh tempo / tidak terbit" };
    const set = await q<{ value: { reminder_days?: number[] } } | null>(ctx.db.from("app_settings").select("value").eq("key", "finance").maybeSingle());
    const days = set?.value.reminder_days ?? [-3, 0, 3, 7], kind = (d: number) => (d < 0 ? "due_soon" : d === 0 ? "due" : d <= 3 ? "overdue_3" : "overdue_7");
    const rows = days.map((d) => ({ type: "invoice_reminder", client_id: job.client_id, payload: { invoice_id: inv.id, kind: kind(d), day: d }, run_after: new Date(`${inv.due_on}T09:00:00+07:00`).getTime() + d * 864e5, idem_key: `rem-${inv.id}-${d}` }))
      .filter((r) => r.run_after > Date.now() - 3600e3).map((r) => ({ ...r, run_after: new Date(Math.max(r.run_after, Date.now())).toISOString() }));
    if (rows.length) await q(ctx.db.from("jobs").upsert(rows, { onConflict: "idem_key", ignoreDuplicates: true }));
    return { scheduled: rows.length };
  },
  /** Pengingat tagihan (email + WhatsApp siap kirim). Batal sendiri bila sudah lunas/void. */
  async invoice_reminder(job, ctx) {
    const inv = await q<{ id: string; number: string; total: number; due_on: string; status: string; client_id: string }>(ctx.db.from("invoices").select("id,number,total,due_on,status,client_id").eq("id", job.payload.invoice_id).single());
    if (inv.status !== "issued") return { skipped: `invoice ${inv.status}` };
    const kind = String(job.payload.kind ?? "manual"), c = await contactOf(ctx, inv.client_id); if (!c) return { skipped: "kontak belum ada" };
    const paid = await q<{ paid_amount: number | null; amount: number }[]>(ctx.db.from("payments").select("paid_amount,amount").eq("invoice_id", inv.id).eq("status", "paid"));
    const sisa = Number(inv.total) - paid.reduce((a, p) => a + Number(p.paid_amount ?? p.amount), 0), rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
    const tgl = new Date(inv.due_on + "T00:00:00+07:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
    const line = { due_soon: `is due on ${tgl} (in 3 days)`, due: `is due today`, overdue_3: `was due on ${tgl}`, overdue_7: `is now a week past its due date of ${tgl}`, manual: `is due on ${tgl}` }[kind] ?? `is due on ${tgl}`;
    const url = `${ctx.site}/portal/${inv.client_id}`;
    await ctx.mail({ to: c.email, idempotencyKey: `rem-${inv.id}-${kind}-${job.id}`, subject: `Payment reminder: invoice ${inv.number}`, text: `Hi ${c.pic_name},\n\nA friendly reminder that invoice ${inv.number} for ${rp(sisa)} ${line}. You can pay via Virtual Account/QRIS or manual transfer in the portal:\n${url}\n\nIf you have already paid, please disregard this message. Thank you very much.\n\nSuspend-cy` });
    await ctx.wa({ clientId: inv.client_id, to: c.whatsapp, purpose: "reminder", key: `wa-rem-${inv.id}-${kind}`, body: `Hi ${c.pic_name}, a quick reminder that invoice ${inv.number} (${rp(sisa)}) ${line}. Pay via the portal: ${url} . If you have already paid, please ignore this message. Thank you 🙏` });
    await q(ctx.db.from("invoice_reminders").upsert({ invoice_id: inv.id, kind, channels: ["email", "whatsapp"], sent_at: new Date().toISOString() }, { onConflict: "invoice_id,kind" }));
    if (kind === "overdue_7") await q(ctx.db.rpc("notify", { p_client: inv.client_id, p_audience: "team", p_kind: "invoice.overdue", p_title: `Tagihan ${inv.number} telat 7 hari`, p_body: `Sisa ${rp(sisa)}. Pertimbangkan menghubungi klien langsung.`, p_link: "/dashboard/keuangan" }));
    return { sent: kind, sisa };
  },
  /** Agent Finance: baca nominal di bukti transfer (AI vision bila aktif). Hasil dipakai owner saat konfirmasi; selisih → anomali. */
  async read_payment_proof(job, ctx) {
    const p = await q<{ id: string; amount: number; proof_asset_id: string | null }>(ctx.db.from("payments").select("id,amount,proof_asset_id").eq("id", job.payload.payment_id).single());
    if (!p.proof_asset_id) { await q(ctx.db.from("payments").update({ proof_read: { engine: "none", note: "Tanpa bukti" } }).eq("id", p.id)); return { skipped: "tanpa bukti" }; }
    if (!aiEnabled()) { await q(ctx.db.from("payments").update({ proof_read: { engine: "none", note: "AI nonaktif — cek manual" } }).eq("id", p.id)); return { engine: "none" }; }
    const a = await q<{ storage_path: string | null; url: string | null; mime: string | null }>(ctx.db.from("assets").select("storage_path,url,mime").eq("id", p.proof_asset_id).single());
    if (a.mime && !a.mime.startsWith("image/")) { await q(ctx.db.from("payments").update({ proof_read: { engine: "none", note: "Bukti berupa PDF — cek manual" } }).eq("id", p.id)); return { skipped: "bukan gambar" }; }
    const url = a.url ?? (a.storage_path && ctx.db.storage ? (await ctx.db.storage.from("assets").createSignedUrl(a.storage_path, 600)).data?.signedUrl : null);
    if (!url) throw new Error("Tidak bisa membuka bukti");
    const { data } = await callLlmJson<{ amount: number | null; date: string | null; bank: string | null; sender: string | null; reference: string | null; confidence: number; note: string | null }>(ctx.db, {
      purpose: "payment_proof", clientId: job.client_id, jobId: job.id, maxTokens: 400, images: [{ url }],
      system: "Kamu membaca bukti transfer/QRIS bank Indonesia. Jangan menebak: bila nominal tidak terbaca jelas, isi null. Balas HANYA JSON.",
      prompt: `Tagihan yang diharapkan Rp${Number(p.amount).toLocaleString("id-ID")}. Baca dari gambar: {"amount": angka rupiah tanpa titik (nominal yang ditransfer, bukan saldo/biaya admin), "date": "YYYY-MM-DD", "bank": "nama bank/e-wallet", "sender": "nama pengirim", "reference": "no referensi", "confidence": 0..1, "note": "catatan singkat bila ada kejanggalan (mis. status gagal/pending, nama penerima beda)"}` });
    const read = { engine: "ai", amount: data.amount != null ? Math.round(Number(data.amount)) : null, date: data.date, bank: data.bank, sender: data.sender, reference: data.reference, confidence: Number(data.confidence ?? 0), note: data.note };
    await q(ctx.db.from("payments").update({ proof_read: read }).eq("id", p.id));
    if (read.amount != null && read.amount !== Number(p.amount)) await q(ctx.db.rpc("notify", { p_client: job.client_id, p_audience: "team", p_kind: "finance.proof", p_title: "Nominal bukti transfer berbeda dari tagihan", p_body: `Bukti Rp${read.amount.toLocaleString("id-ID")} vs tagihan Rp${Number(p.amount).toLocaleString("id-ID")}. Cek sebelum konfirmasi.`, p_link: "/dashboard/keuangan" }));
    return read;
  },
  /** Gerbang 1/2: catatan per item → agen terkait (copy → Copywriter, desain → Agent Desain, video → Agent Editor, umum → tugas PM). */
  async route_revisions(job, ctx) {
    const items = await q<{ id: string; slot_id: string | null; target: string; note: string }[]>(ctx.db.rpc("mark_items_routed", { p_gate: job.payload.gate_id }));
    const out: Record<string, number> = {};
    for (const it of items) {
      const k = it.target; out[k] = (out[k] ?? 0) + 1;
      if (it.slot_id && k === "copy") { await q(ctx.db.from("content_calendar").update({ copy_status: "changes", copy_note: it.note }).eq("id", it.slot_id)); await q(ctx.db.rpc("emit_event", { p_type: "copy.requested", p_client: job.client_id, p_payload: { slot_id: it.slot_id, note: it.note } })); }
      else if (it.slot_id && k === "design") await runDesign(ctx.db, it.slot_id, { note: it.note });
      else if (it.slot_id && k === "video") {
        const ft = await q<{ id: string }[]>(ctx.db.from("slot_footage").select("id").eq("slot_id", it.slot_id).limit(1));
        if (ft.length) { try { await q(ctx.db.rpc("request_video_edit", { p_slot: it.slot_id, p_note: it.note, p_edl: null })); } catch (e) { await ctx.log("Revisi video ditunda: " + (e as Error).message, null, "warn"); } }
        else await q(ctx.db.from("tasks").insert({ client_id: job.client_id, title: "Revisi video (belum ada footage)", role: "editor", status: "rev", due: addDays(2), brief: `${it.note}\n[ref:item-${it.id}]`, auto: true }));
      } else await q(ctx.db.from("tasks").insert({ client_id: job.client_id, title: `Revisi${it.slot_id ? " konten" : " umum"}`, role: "pm", status: "rev", due: addDays(2), brief: `${it.note}\n[ref:item-${it.id}]`, auto: true }));
    }
    await ctx.log("Revisi diteruskan ke agen", out); return out;
  },
  /** Feed ditolak di Gerbang 1 → semua slot ditulis ulang (copy → desain menyusul saat copy disetujui). */
  async rewrite_feed(job, ctx) {
    const slots = await q<{ id: string }[]>(ctx.db.from("content_calendar").select("id").eq("client_id", job.client_id).eq("period", job.payload.period).neq("format", "story"));
    const note = `Feed ditolak: ${String(job.payload.note ?? "")}. Tulis ulang dengan sudut baru.`;
    for (const s of slots) { await q(ctx.db.from("content_calendar").update({ copy_status: "changes", copy_note: note }).eq("id", s.id)); await q(ctx.db.rpc("emit_event", { p_type: "copy.requested", p_client: job.client_id, p_payload: { slot_id: s.id, note } })); }
    return { slots: slots.length };
  },
  /** Notifikasi → email (tim: owner + tim yang ditugaskan; klien: kontak PIC) + WhatsApp siap kirim untuk klien. In-app sudah tercatat di tabel notifications. */
  async deliver_notification(job, ctx) {
    const n = await q<{ id: number; client_id: string | null; audience: string; title: string; body: string | null; link: string | null }>(ctx.db.from("notifications").select("id,client_id,audience,title,body,link").eq("id", job.payload.notification_id).single());
    const url = n.link ? `${ctx.site}${n.link}` : ctx.site;
    if (n.audience === "client") {
      if (!n.client_id) return { skipped: "tanpa klien" };
      const c = await contactOf(ctx, n.client_id); if (!c) return { skipped: "kontak klien belum ada" };
      await ctx.mail({ to: c.email, idempotencyKey: `notif-${n.id}`, subject: n.title, text: `Hi ${c.pic_name},\n\n${n.body ?? ""}\n\n${url}\n\nSuspend-cy` });
      await ctx.wa({ clientId: n.client_id, to: c.whatsapp, purpose: "review", key: `wa-notif-${n.id}`, body: `Hi ${c.pic_name}, ${n.title}. ${n.body ?? ""}\n${url}` });
      return { client: 1 };
    }
    const owners = await q<{ id: string; email: string }[]>(ctx.db.from("profiles").select("id,email").eq("role", "owner").eq("active", true));
    const ids = n.client_id ? (await q<{ assignee: string | null }[]>(ctx.db.from("tasks").select("assignee").eq("client_id", n.client_id).not("assignee", "is", null))).map((t) => t.assignee!) : [];
    const tim = ids.length ? await q<{ id: string; email: string }[]>(ctx.db.from("profiles").select("id,email").in("id", Array.from(new Set(ids))).eq("active", true).eq("role", "tim")) : [];
    const to = Array.from(new Map([...owners, ...tim].map((p) => [p.email, p])).values());
    await Promise.all(to.map((p) => ctx.mail({ to: p.email, idempotencyKey: `notif-${n.id}-${p.id}`, subject: n.title, text: `${n.body ?? ""}\n\n${url}` })));
    return { team: to.length };
  },
  /** Footage baru (3 menit setelah unggahan terakhir) → antre edit otomatis untuk worker video. */
  async auto_video_edit(job, ctx) {
    const slot = String(job.payload.slot_id);
    const last = await q<{ created_at: string }[]>(ctx.db.from("slot_footage").select("created_at").eq("slot_id", slot).order("created_at", { ascending: false }).limit(1));
    if (!last.length) return { skipped: "footage sudah dilepas" };
    if (Date.now() - new Date(last[0].created_at).getTime() < 150e3) return { skipped: "masih ada unggahan baru; job lain menyusul" };
    const ed = await q<{ status: string; created_at: string }[]>(ctx.db.from("video_edits").select("status,created_at").eq("slot_id", slot).order("version", { ascending: false }).limit(1));
    if (ed.length && (["queued", "processing"].includes(ed[0].status) || new Date(ed[0].created_at) > new Date(last[0].created_at))) return { skipped: "sudah ada edit untuk footage terbaru" };
    const id = await q<string>(ctx.db.rpc("request_video_edit", { p_slot: slot, p_note: null, p_edl: null }));
    await ctx.log("Agent Editor: edit otomatis diantre untuk worker video", { edit_id: id });
    return { edit_id: id };
  },
  /** Video selesai dirender / gagal → kabari owner (email) supaya direview atau worker dicek. */
  async notify_video(job, ctx) {
    const ok = !job.payload.error, c = await q<{ name: string }>(ctx.db.from("clients").select("name").eq("id", job.client_id).single());
    const owners = await q<{ email: string }[]>(ctx.db.from("profiles").select("email").eq("role", "owner").eq("active", true));
    const link = `${ctx.site}/dashboard/kalender?client=${job.client_id}`;
    await Promise.all(owners.map((o) => ctx.mail({ to: o.email, idempotencyKey: `video-${job.payload.edit_id}-${o.email}`, subject: ok ? `Video siap direview: ${c.name} (v${job.payload.version})` : `Edit video gagal: ${c.name}`, text: ok ? `Agent Editor selesai merender video versi ${job.payload.version}. Cek potongan, caption, dan musik sebelum disetujui.\n\n${link}` : `Worker video gagal: ${String(job.payload.error ?? "-")}\nCek footage atau jalankan ulang dari Kalender.\n\n${link}` })));
    return { mailed: owners.length };
  },
  /** Klien/owner minta mockup 3D → tugas untuk desainer. */
  async notify_mockup(job, ctx) {
    const title = `Mockup 3D: ${String(job.payload.obj)}`, mid = String(job.payload.mockup_id);
    const ex = await q<{ id: string }[]>(ctx.db.from("tasks").select("id").eq("client_id", job.client_id).eq("brief", `mockup:${mid}`).limit(1));
    if (!ex.length) await q(ctx.db.from("tasks").insert({ client_id: job.client_id, title, step: 6, role: "3d", due: addDays(3), brief: `mockup:${mid}`, auto: true }));
    return { task: !ex.length };
  },
  /** Tahap 11: unggah ke Instagram tepat di jam tayang (Meta Graph API) atau beri tahu tim untuk unggah manual. */
  async publish_slot(job, ctx) { return publishSlot(job, ctx, (url, init) => fetch(url, init)); }
};
