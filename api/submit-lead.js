// Centralized lead-submission endpoint for every form on the site.
//
// Website form (fetch, JSON body) -> this function -> Make.com webhook -> Brevo CRM + automation.
// See MAKE-BREVO-SETUP.md for the Make.com scenario this feeds and the Brevo field mapping.
//
// This function never talks to Brevo directly — it only normalizes and forwards to one Make.com
// webhook URL, kept out of client code entirely (MAKE_WEBHOOK_URL, a server-only env var).
//
// Best-effort protections only (see each section): this runs on Vercel's serverless Node runtime,
// which does not guarantee a warm instance or shared memory between invocations. The in-memory
// rate-limit and dedup maps below work within a single warm instance and reset on cold start —
// real abuse protection is Vercel's own platform-level mitigation, not this code. Documented
// plainly in MAKE-BREVO-SETUP.md rather than oversold here.

const ALLOWED_ORIGINS = [
  "https://webconvertpro.com",
  "https://www.webconvertpro.com",
];
const CONSENT_WORDING_VERSION = "v1";
const MAKE_TIMEOUT_MS = 8000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 8;
const DEDUP_TTL_MS = 5 * 60_000;

// Module-scope state — see the file-level comment above re: its real guarantees.
const rateLimitHits = new Map(); // ip -> number[] (timestamps)
const seenSubmissions = new Map(); // submission_id -> { status, body, at }

function isAllowedOrigin(origin) {
  if (!origin) return true; // many legitimate same-origin requests omit this header — don't hard-fail on absence
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Vercel preview deployments, e.g. https://webconvertpro-git-<branch>-<team>.vercel.app
  return /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) || /^http:\/\/localhost:\d+$/.test(origin);
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket && req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateLimitHits.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  hits.push(now);
  rateLimitHits.set(ip, hits);
  return hits.length > RATE_LIMIT_MAX;
}

function pruneSeen() {
  const now = Date.now();
  for (const [id, entry] of seenSubmissions) {
    if (now - entry.at > DEDUP_TTL_MS) seenSubmissions.delete(id);
  }
}

function wantsJson(req) {
  const accept = req.headers.accept || "";
  return accept.includes("application/json");
}

function splitName(fullName) {
  const trimmed = (fullName || "").trim();
  if (!trimmed) return { first: "", last: "" };
  const parts = trimmed.split(/\s+/);
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Basic input hygiene for every free-text field forwarded downstream: strip control characters
// (not HTML — Brevo/Make own their own output-escaping; this is just junk-data hygiene) and cap
// length so one oversized field can't bloat the payload or an email template built from it.
function clean(value, maxLen) {
  if (typeof value !== "string") return "";
  const stripped = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").trim();
  return stripped.slice(0, maxLen || 300);
}

function buildPayload(body, req) {
  const { first, last } = splitName(clean(body.name, 160));
  const leadSource = clean(body.source || body.offer || body.form_type, 80);
  return {
    submission_id: clean(body.submission_id, 100),
    form_type: clean(body.form_type, 80) || leadSource,
    lead_source: leadSource,
    first_name: clean(first, 80),
    last_name: clean(last, 80),
    full_name: clean(body.name, 160),
    email: clean(body.email, 200).toLowerCase(),
    phone: clean(body.phone, 40),
    business_name: clean(body.business, 160),
    industry: clean(body.trade, 120),
    business_location: clean(body.city || body.service_area, 120),
    existing_website: clean(body.website, 200),
    services_of_interest: clean(body.service, 120),
    project_description: clean(body.project_description, 2000),
    budget: clean(body.budget, 80),
    message: clean(body.message, 2000),
    landing_page_url: clean(body.landing_page, 300),
    submitted_at: body.submitted_at || new Date().toISOString(),
    utm_source: clean(body.utm_source, 120),
    utm_medium: clean(body.utm_medium, 120),
    utm_campaign: clean(body.utm_campaign, 120),
    utm_content: clean(body.utm_content, 120),
    utm_term: clean(body.utm_term, 120),
    referrer: clean(body.referrer, 300),
    first_touch_source: clean(body.first_touch_source, 120),
    marketing_consent: body.marketing_consent === "yes",
    consent_timestamp: body.marketing_consent === "yes" ? (body.consent_timestamp || new Date().toISOString()) : "",
    consent_wording_version: body.marketing_consent === "yes" ? CONSENT_WORDING_VERSION : "",
    site: "webconvertpro.com",
  };
}

async function forwardToMake(payload) {
  const webhookUrl = process.env.MAKE_WEBHOOK_URL;
  if (!webhookUrl) {
    return { ok: false, status: 500, reason: "not_configured" };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MAKE_TIMEOUT_MS);
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return { ok: res.ok, status: res.status, reason: res.ok ? "ok" : "make_error" };
  } catch (err) {
    const timedOut = err && err.name === "AbortError";
    return { ok: false, status: timedOut ? 504 : 502, reason: timedOut ? "timeout" : "network" };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "method_not_allowed" });
    return;
  }

  const origin = req.headers.origin;
  if (!isAllowedOrigin(origin)) {
    res.status(403).json({ ok: false, error: "origin_not_allowed" });
    return;
  }

  const body = typeof req.body === "object" && req.body ? req.body : {};
  const redirectTarget = typeof body._redirect === "string" && body._redirect.startsWith("/") ? body._redirect : "/thank-you/";

  function respond(status, result) {
    if (wantsJson(req)) {
      res.status(status).json(result);
    } else {
      // No-JS progressive-enhancement fallback: a plain form POST expects a page, not JSON.
      // Matches this site's pre-existing no-JS behavior of always landing on the thank-you page
      // (there's no inline error UI to show without JS either way).
      res.writeHead(303, { Location: redirectTarget });
      res.end();
    }
  }

  // Honeypot: real users never fill this hidden field. Pretend success, drop silently — never
  // forward spam to Make/Brevo, and never tip the bot off that it was caught.
  if (body._hp) {
    respond(200, { ok: true });
    return;
  }

  if (!isValidEmail(typeof body.email === "string" ? body.email.trim() : body.email)) {
    respond(400, { ok: false, error: "invalid_email" });
    return;
  }

  const ip = clientIp(req);
  if (isRateLimited(ip)) {
    respond(429, { ok: false, error: "rate_limited" });
    return;
  }

  pruneSeen();
  const submissionId = body.submission_id;
  if (submissionId && seenSubmissions.has(submissionId)) {
    const cached = seenSubmissions.get(submissionId);
    respond(cached.status, cached.body);
    return;
  }

  const payload = buildPayload(body, req);
  const result = await forwardToMake(payload);

  // Privacy-conscious logging: structural metadata only, never name/email/phone/message content.
  console.log(JSON.stringify({
    at: new Date().toISOString(),
    form_type: payload.form_type,
    ok: result.ok,
    status: result.status,
    reason: result.reason,
  }));

  const responseStatus = result.ok ? 200 : (result.status >= 400 && result.status < 600 ? result.status : 502);
  const responseBody = result.ok ? { ok: true } : { ok: false, error: result.reason };

  if (submissionId) {
    seenSubmissions.set(submissionId, { status: responseStatus, body: responseBody, at: Date.now() });
  }

  respond(responseStatus, responseBody);
}
