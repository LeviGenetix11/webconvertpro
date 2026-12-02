// Scheduled job (Vercel Cron, daily — see vercel.json) that looks for new consultation bookings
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

const BOOKING_MARKER = "default_cita";
const LOOKBACK_HOURS = 26; // >24h safety margin over the daily cron cadence
const TIMEOUT_MS = 8000;

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function getGoogleAccessToken() {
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

async function listRecentBookings(accessToken) {
  const updatedMin = new Date(Date.now() - LOOKBACK_HOURS * 3600_000).toISOString();
  const res = await fetchWithTimeout("https://www.googleapis.com/calendar/v3/calendars/primary/events?" + new URLSearchParams({
    updatedMin, maxResults: "50", singleEvents: "true", orderBy: "updated",
  }), { headers: { Authorization: "Bearer " + accessToken } }, TIMEOUT_MS);
  if (!res.ok) throw new Error(`Calendar list failed: ${res.status}`);
  const data = await res.json();
  return (data.items || []).filter((e) => e.extendedProperties && e.extendedProperties.shared && e.extendedProperties.shared["goo.createdBySet"] === BOOKING_MARKER);
}

function parseBookingDescription(description) {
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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // Explicit truthiness check: without it, a missing CRON_SECRET would make both sides of the
  // comparison "Bearer undefined" and pass trivially — found exactly this way during testing,
  // when a stale local .env.vercel genuinely had no CRON_SECRET and the check still "worked".
  const auth = req.headers.authorization || "";
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    res.status(401).json({ ok: false, error: "unauthorized" });
    return;
  }

  const brevoKey = process.env.BREVO_API_KEY;
  if (!brevoKey || !process.env.GOOGLE_REFRESH_TOKEN) {
    res.status(500).json({ ok: false, error: "not_configured" });
    return;
  }

  const results = { checked: 0, matched: 0, updated: 0, skipped: [] };
  try {
    const accessToken = await getGoogleAccessToken();
    const bookings = await listRecentBookings(accessToken);
    results.checked = bookings.length;

    for (const event of bookings) {
      const parsed = parseBookingDescription(event.description);
      if (!parsed) { results.skipped.push({ eventId: event.id, reason: "description_not_parseable" }); continue; }
      results.matched++;
      const ok = await upsertBookingContact(parsed.email, parsed.name, brevoKey);
      if (ok) results.updated++;
      else results.skipped.push({ eventId: event.id, reason: "brevo_update_failed" });
    }

    console.log(JSON.stringify({ at: new Date().toISOString(), job: "check-bookings", ...results }));
    res.status(200).json({ ok: true, ...results });
  } catch (err) {
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "check-bookings", error: err.message }));
    res.status(500).json({ ok: false, error: "job_failed" });
  }
}
