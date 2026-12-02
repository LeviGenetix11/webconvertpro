// Scheduled job (Vercel Cron, daily — see vercel.json). Two jobs:
//   1. Backstop sync: marks every consultation booking from the last 26h in Brevo (the instant
//      path, api/calendar-webhook.js, normally gets there first; this catches anything it missed).
//   2. Renews the Google Calendar push channel that drives the instant path (channels can't be
//      extended, so a fresh 27h channel is opened every day — see lib/booking-sync.js).
// Booking detection, description parsing and the Brevo upsert all live in lib/booking-sync.js.
import { getGoogleAccessToken, runBookingSync, openCalendarWatch, DAILY_LOOKBACK_HOURS } from "../lib/booking-sync.js";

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

  try {
    const accessToken = await getGoogleAccessToken();
    const results = await runBookingSync({ lookbackHours: DAILY_LOOKBACK_HOURS, brevoKey, accessToken });
    // Channel renewal is best-effort: a failure here must not hide a successful sync, and the
    // daily backstop above keeps bookings flowing (just not instantly) until it's fixed.
    let watch;
    try { watch = await openCalendarWatch(accessToken); }
    catch (err) { watch = { error: err.message }; }
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "check-bookings", ...results, watch }));
    res.status(200).json({ ok: true, ...results, watch });
  } catch (err) {
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "check-bookings", error: err.message }));
    res.status(500).json({ ok: false, error: "job_failed" });
  }
}
