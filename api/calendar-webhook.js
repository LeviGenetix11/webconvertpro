// Google Calendar push-notification receiver: makes consultation bookings reach Brevo within
// seconds instead of waiting for the daily cron. The channel is opened/renewed by
// api/check-bookings.js; shared logic is in lib/booking-sync.js.
//
// Google sends no event details, only "something changed" (X-Goog-Resource-State: exists) plus
// the channel token we set. So on each valid notification this runs a short-lookback sync, which
// is idempotent. The first message on a new channel is a "sync" handshake: acknowledged and ignored.
import { isValidChannelToken, runBookingSync, WEBHOOK_LOOKBACK_HOURS } from "../lib/booking-sync.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ ok: false, error: "method_not_allowed" }); return; }

  const h = req.headers || {};
  if (!isValidChannelToken(h["x-goog-channel-token"])) {
    res.status(401).json({ ok: false, error: "unauthorized" });
    return;
  }

  const state = h["x-goog-resource-state"];
  if (state === "sync") {
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "calendar-webhook", state, channel: h["x-goog-channel-id"], handshake: true }));
    res.status(200).json({ ok: true, handshake: true });
    return;
  }

  const brevoKey = process.env.BREVO_API_KEY;
  if (!brevoKey || !process.env.GOOGLE_REFRESH_TOKEN) { res.status(500).json({ ok: false, error: "not_configured" }); return; }

  try {
    const results = await runBookingSync({ lookbackHours: WEBHOOK_LOOKBACK_HOURS, brevoKey });
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "calendar-webhook", state, channel: h["x-goog-channel-id"], ...results }));
    res.status(200).json({ ok: true, ...results });
  } catch (err) {
    // 200 regardless: Google retries non-2xx with backoff, and the daily cron is the backstop.
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "calendar-webhook", error: err.message }));
    res.status(200).json({ ok: false, error: "sync_failed" });
  }
}
