// Shared booking-sync logic used by api/check-bookings.js (daily cron + push-channel renewal)
// and api/calendar-webhook.js (instant, Google Calendar push notifications). Looks for new consultation bookings
// made through the Google Calendar Appointment Schedule (site.calendarUrl) and marks the matching
// Brevo contact as having booked a consultation.
//
// Detection: a real Appointment Schedule booking carries
// extendedProperties.shared["goo.createdBySet"] === "default_cita" — confirmed 2026-12-02 by
// inspecting a real test booking's API response, not guessed. This cleanly excludes every other
// calendar event (meetings created by hand, recurring reminders, birthdays, etc).
//
// Matching: the booking form's own confirmation description contains "Booked by\n<name>\n<email>",
// which Google's Appointment Schedule writes into every booking's description field (confirmed
// from the same real test booking). Parsed with a regex below rather than assumed from docs, since
// this isn't documented anywhere — it was read directly off a real event.
//
// Scope, deliberately: this only sets contact attributes (CONSULTATION_STATUS, LEAD_STATUS). It
// does not move a CRM deal to a "Consultation Booked" pipeline stage, because that stage doesn't
// exist yet in Brevo (pipeline-config.json's manualAddSuggestion — still pending manual setup).
// Revisit once the stage exists and has a real id to reference.

import { createHmac, timingSafeEqual } from "node:crypto";
import { leadEmailsOn, safeFirstName, LEAD_EMAIL_TEMPLATES } from "./lead-emails.js";

const BOOKING_MARKER = "default_cita";
export const DAILY_LOOKBACK_HOURS = 26; // >24h safety margin over the daily cron cadence
export const WEBHOOK_LOOKBACK_HOURS = 2; // a push arrives seconds after the change; 2h covers retries/clock skew
const TIMEOUT_MS = 8000;

export async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export async function getGoogleAccessToken() {
  const res = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  }, TIMEOUT_MS);
  if (!res.ok) throw new Error(`Google token refresh failed: ${res.status}`);
  const data = await res.json();
  return data.access_token;
}

async function listRecentBookings(accessToken, lookbackHours) {
  const updatedMin = new Date(Date.now() - lookbackHours * 3600_000).toISOString();
  const res = await fetchWithTimeout("https://www.googleapis.com/calendar/v3/calendars/primary/events?" + new URLSearchParams({
    updatedMin, maxResults: "50", singleEvents: "true", orderBy: "updated",
  }), { headers: { Authorization: "Bearer " + accessToken } }, TIMEOUT_MS);
  if (!res.ok) throw new Error(`Calendar list failed: ${res.status}`);
  const data = await res.json();
  return (data.items || []).filter((e) => e.extendedProperties && e.extendedProperties.shared && e.extendedProperties.shared["goo.createdBySet"] === BOOKING_MARKER);
}

export function parseBookingDescription(description) {
  if (!description) return null;
  // "<b>Booked by</b>\nName\nemail@example.com\n<br>..."
  const m = description.match(/Booked by<\/b>\s*\n?([^\n<]+)\n?([^\s<][^\n<]*@[^\n<]+)/);
  if (!m) return null;
  return { name: m[1].trim(), email: m[2].trim() };
}

// Create-or-update, not update-only: someone can reach the public booking page directly without
// ever having submitted a website form first (several CTAs link straight to it) — confirmed this
// matters live, since the real test booking's email had no existing Brevo contact and a plain
// PUT (update-only) correctly failed against it. This captures every real booking either way.
async function upsertBookingContact(email, name, apiKey) {
  const { first, last } = splitName(name);
  const attributes = { CONSULTATION_STATUS: "booked", LEAD_STATUS: "Consultation Booked" };
  if (first) attributes.FIRSTNAME = first;
  if (last) attributes.LASTNAME = last;
  const res = await fetchWithTimeout("https://api.brevo.com/v3/contacts", {
    method: "POST",
    headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      email, attributes, updateEnabled: true,
      listIds: [10], // Consultation Leads — see brevo-setup/list-ids.json
    }),
  }, TIMEOUT_MS);
  return res.ok || res.status === 204;
}

function splitName(fullName) {
  const trimmed = (fullName || "").trim();
  if (!trimmed) return { first: "", last: "" };
  const parts = trimmed.split(/\s+/);
  return { first: parts[0], last: parts.slice(1).join(" ") };
}


// One pass: find bookings updated in the last `lookbackHours` and mark each booker in Brevo.
// Idempotent: re-processing the same booking just re-applies the same attributes and list.
export async function runBookingSync({ lookbackHours, brevoKey, accessToken }) {
  const results = { checked: 0, matched: 0, updated: 0, skipped: [] };
  const token = accessToken || await getGoogleAccessToken();
  const bookings = await listRecentBookings(token, lookbackHours);
  results.checked = bookings.length;
  for (const event of bookings) {
    const parsed = parseBookingDescription(event.description);
    if (!parsed) { results.skipped.push({ eventId: event.id, reason: "description_not_parseable" }); continue; }
    results.matched++;
    const ok = await upsertBookingContact(parsed.email, parsed.name, brevoKey);
    if (ok) {
      results.updated++;
      const prep = await sendConsultationPrep(parsed, event, brevoKey);
      if (prep === "sent") results.prepSent = (results.prepSent || 0) + 1;
    } else results.skipped.push({ eventId: event.id, reason: "brevo_update_failed" });
  }
  return results;
}

// ---------- Google Calendar push notifications (instant sync) ----------
// Google POSTs to WEBHOOK_URL whenever anything on the primary calendar changes. A channel can't
// be renewed in place, so the daily cron opens a fresh one with a 27h lifetime: channels overlap
// by up to ~3h (the sync is idempotent, so a doubled notification is harmless), and if one daily
// run is missed the cron's own 26h lookback still catches every booking. No storage needed.

export const WEBHOOK_URL = "https://webconvertpro.com/api/calendar-webhook";
export const CHANNEL_TTL_SECONDS = 27 * 3600;

// Channel token = HMAC of CRON_SECRET, so no extra secret has to be configured. Google echoes it
// back in X-Goog-Channel-Token on every notification; anything else is rejected.
export function channelToken(secret = process.env.CRON_SECRET) {
  if (!secret) return null;
  return createHmac("sha256", secret).update("calendar-webhook-v1").digest("hex");
}

export function isValidChannelToken(received, secret = process.env.CRON_SECRET) {
  const expected = channelToken(secret);
  if (!expected || typeof received !== "string" || received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

export async function openCalendarWatch(accessToken) {
  const token = channelToken();
  if (!token) throw new Error("CRON_SECRET missing — can't sign the push channel");
  const id = `wcp-bookings-${Date.now()}`;
  const res = await fetchWithTimeout("https://www.googleapis.com/calendar/v3/calendars/primary/events/watch", {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ id, type: "web_hook", address: WEBHOOK_URL, token, params: { ttl: String(CHANNEL_TTL_SECONDS) } }),
  }, TIMEOUT_MS);
  const body = await res.text();
  if (!res.ok) throw new Error(`Calendar watch failed: ${res.status} ${body.slice(0, 200)}`);
  const data = JSON.parse(body);
  return { id: data.id, expiration: data.expiration ? new Date(Number(data.expiration)).toISOString() : null };
}

// ---------- "What to expect" email after a booking ----------
// Google's own confirmation + calendar invite already went out, so this adds context only.
// Once per booking: CONSULTATION_PREP_SENT holds the event id it was sent for. Only for
// appointments still in the future. Gated by LEAD_EMAILS_MODE=on.
export function formatWhen(event) {
  const iso = event && event.start && (event.start.dateTime || event.start.date);
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export async function sendConsultationPrep(parsed, event, apiKey) {
  if (!leadEmailsOn()) return "off";
  const when = formatWhen(event);
  const start = Date.parse((event.start && (event.start.dateTime || event.start.date)) || "");
  if (!when || !(start > Date.now())) return "not_future";
  const headers = { "api-key": apiKey, accept: "application/json", "content-type": "application/json" };
  const url = "https://api.brevo.com/v3/contacts/" + encodeURIComponent(parsed.email.toLowerCase());
  try {
    const c = await fetchWithTimeout(url, { headers }, TIMEOUT_MS);
    if (!c.ok) return "contact_unreadable";
    const attrs = (await c.json()).attributes || {};
    if (attrs.CONSULTATION_PREP_SENT === event.id) return "duplicate";
    const mark = await fetchWithTimeout(url, { method: "PUT", headers, body: JSON.stringify({ attributes: { CONSULTATION_PREP_SENT: event.id } }) }, TIMEOUT_MS);
    if (!mark.ok) return "mark_failed";
    const first = safeFirstName(splitName(parsed.name).first);
    const send = await fetchWithTimeout("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers,
      body: JSON.stringify({ templateId: LEAD_EMAIL_TEMPLATES.consultation, to: [{ email: parsed.email, ...(first ? { name: first } : {}) }], params: { FIRSTNAME: first, WHEN: when }, tags: ["consultation-prep"] }),
    }, TIMEOUT_MS);
    if (send.ok) return "sent";
    await fetchWithTimeout(url, { method: "PUT", headers, body: JSON.stringify({ attributes: { CONSULTATION_PREP_SENT: attrs.CONSULTATION_PREP_SENT || "" } }) }, TIMEOUT_MS).catch(() => {});
    return "send_failed";
  } catch (err) { return "error"; }
}
