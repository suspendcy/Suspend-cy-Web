import "server-only";
/**
 * Kalender — GRATIS:
 *  • Google Calendar API (kuota gratis) dengan akun Google owner: membuat acara + tautan Google Meet otomatis.
 *    Isi GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN (lihat README), opsional GOOGLE_CALENDAR_ID (default "primary").
 *  • Tanpa itu: file undangan .ics dilampirkan di email (bisa ditambahkan ke Google/Apple/Outlook Calendar dengan sekali klik).
 */
export type CalEvent = { uid: string; title: string; description: string; start: Date; end: Date; location?: string | null; meet?: boolean; attendees?: string[] };
export const gcalEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
const CAL = () => encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || "primary");

async function token(): Promise<string> {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, refresh_token: process.env.GOOGLE_REFRESH_TOKEN!, grant_type: "refresh_token" }) });
  const j = (await r.json()) as { access_token?: string; error_description?: string };
  if (!r.ok || !j.access_token) throw new Error(`Google token: ${j.error_description ?? r.status}`);
  return j.access_token;
}
function gBody(e: CalEvent) {
  return { summary: e.title, description: e.description, location: e.location ?? undefined,
    start: { dateTime: e.start.toISOString(), timeZone: "Asia/Jakarta" }, end: { dateTime: e.end.toISOString(), timeZone: "Asia/Jakarta" },
    attendees: e.attendees?.map((email) => ({ email })),
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }, { method: "email", minutes: 24 * 60 }] },
    ...(e.meet ? { conferenceData: { createRequest: { requestId: e.uid, conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}) };
}
/** Buat atau perbarui acara (id sudah ada = perbarui). Undangan Google tidak dikirim (sendUpdates=none); email undangan dikirim aplikasi. */
export async function upsertGoogleEvent(e: CalEvent, existingId?: string | null): Promise<{ id: string; meetUrl: string | null; htmlLink: string }> {
  const t = await token(), base = `https://www.googleapis.com/calendar/v3/calendars/${CAL()}/events`;
  const url = existingId ? `${base}/${encodeURIComponent(existingId)}?conferenceDataVersion=1&sendUpdates=none` : `${base}?conferenceDataVersion=1&sendUpdates=none`;
  const r = await fetch(url, { method: existingId ? "PATCH" : "POST", headers: { Authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify(gBody(e)) });
  const j = (await r.json()) as { id?: string; hangoutLink?: string; htmlLink?: string; error?: { message: string } };
  if (!r.ok || !j.id) throw new Error(`Google Calendar: ${j.error?.message ?? r.status}`);
  return { id: j.id, meetUrl: j.hangoutLink ?? null, htmlLink: j.htmlLink ?? "" };
}
export async function deleteGoogleEvent(id: string) {
  const t = await token();
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${CAL()}/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: "DELETE", headers: { Authorization: `Bearer ${t}` } });
  if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Google Calendar hapus: ${r.status}`);
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** File .ics standar (RFC 5545). sequence dinaikkan saat jadwal diubah; method CANCEL untuk pembatalan. */
export function buildIcs(e: CalEvent & { sequence?: number; cancel?: boolean; organizer?: string }) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Suspend-cy//Studio Ops//ID", "CALSCALE:GREGORIAN", `METHOD:${e.cancel ? "CANCEL" : "PUBLISH"}`, "BEGIN:VEVENT",
    `UID:${e.uid}@suspendcy`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(e.start)}`, `DTEND:${icsDate(e.end)}`, `SEQUENCE:${e.sequence ?? 0}`,
    `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.description)}`, ...(e.location ? [`LOCATION:${esc(e.location)}`] : []), `STATUS:${e.cancel ? "CANCELLED" : "CONFIRMED"}`,
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
  // lipat baris >75 oktet sesuai standar
  return lines.map((l) => l.length <= 74 ? l : l.match(/.{1,73}/g)!.join("\r\n ")).join("\r\n") + "\r\n";
}
