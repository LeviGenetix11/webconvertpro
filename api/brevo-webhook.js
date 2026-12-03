// Brevo marketing webhook receiver: enforces marketing-consent withdrawal immediately.
//
// Registered in Brevo (POST /v3/webhooks, type=marketing) for:
//   unsubscribed, spam  -> the event IS a withdrawal: set MARKETING_CONSENT=false + unlink all opted-in lists
//   contactUpdated      -> if MARKETING_CONSENT was set to false (e.g. by hand in Brevo), unlink lists
//   listAddition        -> if a withdrawn contact is added to an opted-in list, unlink it again
// Unlinking a workflow's trigger list fires its "removed from list" exit condition. Brevo itself
// stops promotional sends to unsubscribed contacts; this keeps lists/attributes truthful too.
//
// Auth: the registered URL carries ?key=<HMAC of CRON_SECRET>; anything else gets 401. Brevo may
// batch events (array body) — each is handled. Always 200 for authenticated requests so a single
// bad event can't trigger Brevo's retry backoff for the whole batch; outcomes are logged.
import { createHmac, timingSafeEqual } from "node:crypto";
import { enforceConsent } from "../lib/consent.js";

export function webhookKey(secret = process.env.CRON_SECRET) {
  if (!secret) return null;
  return createHmac("sha256", secret).update("brevo-webhook-v1").digest("hex");
}

function validKey(received) {
  const expected = webhookKey();
  if (!expected || typeof received !== "string" || received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

function queryKey(req) {
  if (req.query && typeof req.query.key === "string") return req.query.key;
  try { return new URL(req.url, "https://x").searchParams.get("key"); } catch (e) { return null; }
}

// Brevo registers events in camelCase but sends them snake_case (seen live: contact_updated,
// list_addition), so every spelling is accepted.
const WITHDRAWAL_EVENTS = new Set(["unsubscribed", "unsubscribe", "spam", "marked_as_spam", "complaint"]);
const RECONCILE_EVENTS = new Set(["contactUpdated", "contact_updated", "listAddition", "list_addition"]);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ ok: false, error: "method_not_allowed" }); return; }
  if (!validKey(queryKey(req))) { res.status(401).json({ ok: false, error: "unauthorized" }); return; }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) { res.status(500).json({ ok: false, error: "not_configured" }); return; }

  const raw = typeof req.body === "string" ? safeJson(req.body) : req.body;
  const events = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  const outcomes = [];
  for (const ev of events.slice(0, 100)) {
    const type = ev && ev.event;
    const email = ev && (ev.email || (ev.content && ev.content.email));
    if (!email || !(WITHDRAWAL_EVENTS.has(type) || RECONCILE_EVENTS.has(type))) { outcomes.push({ type, action: "ignored" }); continue; }
    try {
      const r = await enforceConsent(email, apiKey, { forceWithdraw: WITHDRAWAL_EVENTS.has(type), reason: WITHDRAWAL_EVENTS.has(type) ? type : "" });
      outcomes.push({ type, ...r });
    } catch (err) {
      outcomes.push({ type, action: "error", message: err && err.message });
    }
  }
  // Privacy: log event types and outcomes only, never the email address.
  console.log(JSON.stringify({ at: new Date().toISOString(), job: "brevo-webhook", outcomes }));
  res.status(200).json({ ok: true, outcomes });
}

function safeJson(s) { try { return JSON.parse(s); } catch (e) { return null; } }
