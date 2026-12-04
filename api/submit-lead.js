// Centralized lead-submission endpoint for every form on the site.
//
// Website form (fetch, JSON body) -> this function -> Brevo API directly (contact + CRM lists).
// See MAKE-BREVO-SETUP.md for history and brevo-setup/ for the provisioning script, field mapping
// (field-mapping.json) and list IDs (list-ids.json) this function's BREVO_* constants mirror by
// hand — keep both in sync manually when either changes, per field-mapping.json's own note.
//
// Rollback without a redeploy: if BREVO_API_KEY is unset, this function falls back to the earlier
// Make.com-webhook path (MAKE_WEBHOOK_URL) automatically. Remove MAKE_WEBHOOK_URL and this
// fallback branch once the Brevo-direct path is confirmed solid in production — not done yet,
// per "keep Formspree/Make available as rollback until verified."
//
// Best-effort protections only (see each section): this runs on Vercel's serverless Node runtime,
// which does not guarantee a warm instance or shared memory between invocations. The in-memory
// rate-limit and dedup maps below work within a single warm instance and reset on cold start —
// real abuse protection is Vercel's own platform-level mitigation, not this code. Documented
// plainly in MAKE-BREVO-SETUP.md rather than oversold here.

import { normalizeFormType, isPreviewPageForm, isPreviewRequest, isDealWorthy, leadEmailKind } from "../lib/form-types.js";
import { sendLeadEmail, sendOwnerTask, kindEnabled, leadEmailsOn, MANUAL_FULFILMENT_KINDS } from "../lib/lead-emails.js";
import { startAuditDraft } from "../lib/site-audit.js";

const ALLOWED_ORIGINS = [
  "https://webconvertpro.com",
  "https://www.webconvertpro.com",
];
const CONSENT_WORDING_VERSION = "v1";
const BREVO_TIMEOUT_MS = 8000;
const MAKE_TIMEOUT_MS = 8000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 8;
const DEDUP_TTL_MS = 5 * 60_000;

// Mirrors brevo-setup/field-mapping.json and brevo-setup/list-ids.json, captured 2026-12-01.
// Re-sync by hand if either changes in Brevo (list IDs are stable once created, but if a list is
// ever deleted and recreated it gets a new id).
const BREVO_ATTRIBUTE_MAP = {
  first_name: "FIRSTNAME", last_name: "LASTNAME", phone: "PHONE", business_name: "BUSINESS_NAME",
  industry: "INDUSTRY", existing_website: "WEBSITE_URL", business_location: "BUSINESS_LOCATION",
  services_of_interest: "SERVICES_REQUESTED", budget: "PROJECT_BUDGET", project_description: "PROJECT_DESCRIPTION",
  lead_source: "LEAD_SOURCE", form_type: "FORM_TYPE", landing_page_url: "LANDING_PAGE",
  submitted_at: "SUBMISSION_DATE", marketing_consent: "MARKETING_CONSENT", consent_timestamp: "CONSENT_TIMESTAMP",
  consent_wording_version: "CONSENT_WORDING_VERSION", utm_source: "UTM_SOURCE", utm_medium: "UTM_MEDIUM",
  utm_campaign: "UTM_CAMPAIGN", utm_content: "UTM_CONTENT", utm_term: "UTM_TERM",
};
const BREVO_LIST_IDS = {
  "All Website Leads": 6, "VSL Campaign Leads": 7, "Free Website Preview Leads": 8, "Website Audit Leads": 9,
  "Consultation Leads": 10, "Website Design Leads": 11, "Local SEO Leads": 12, "Branding Leads": 13,
  "Digital Marketing Leads": 14, "Newsletter Subscribers": 15, "Qualified Leads": 16, "Active Opportunities": 17,
  "Proposal Sent": 18, "Existing Customers": 19, "Past Customers": 20, "Inactive Leads": 21,
  "Marketing Opt-In Contacts": 22, "Free Website Preview Leads (Opted In)": 23, "VSL Campaign Leads (Opted In)": 24,
  "Website Design Leads (Opted In)": 25, "Website Audit Leads (Opted In)": 26, "Past Customers (Opted In)": 27,
  "Inactive Leads (Opted In)": 28, "Visibility Assessment Leads": 31,
};
// Keys are NORMALIZED form types (see normalizeFormType): lowercase, hyphens -> underscores. The
// forms send their hidden `source`/`offer` value (e.g. "website-audit", "missed-call-calculator"),
// never a separate form_type field, so before 2026-12-02 every hyphenated source silently missed
// this map and those leads landed only in "All Website Leads".
const BREVO_FORM_TYPE_TO_LIST = {
  hero: "Free Website Preview Leads", preview: "VSL Campaign Leads", website_audit: "Website Audit Leads",
  local_seo_audit: "Local SEO Leads", competitor_analysis: "Digital Marketing Leads", growth_assessment: "Digital Marketing Leads",
  digital_growth_assessment: "Digital Marketing Leads",
  directory_scan: "Local SEO Leads", branding_preview: "Branding Leads", growth_playbook: "Digital Marketing Leads",
  calculator: "Website Design Leads", missed_call_calculator: "Website Design Leads",
  site_plan: "Website Design Leads",
  gbp: "Local SEO Leads", social: "Digital Marketing Leads", branding: "Branding Leads",
  // Primary site-wide offer since 2026-12-04. No opted-in nurture list yet: consenting leads are
  // flagged MARKETING_CONSENT=true for a future assessment workflow, but not enrolled anywhere.
  visibility_assessment: "Visibility Assessment Leads",
};
const BREVO_FORM_TYPE_TO_OPTED_IN_LIST = {
  hero: "Free Website Preview Leads (Opted In)", preview: "VSL Campaign Leads (Opted In)",
  website_audit: "Website Audit Leads (Opted In)", calculator: "Website Design Leads (Opted In)",
  missed_call_calculator: "Website Design Leads (Opted In)",
  site_plan: "Website Design Leads (Opted In)",
};
// Preview/deal/lead-email rules live in lib/form-types.js and lib/lead-emails.js.
const DEAL_TIMEOUT_MS = 5000;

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

// Form-specific fields that fulfilment needs but that have no Brevo attribute of their own. Before
// 2026-12-04 these were silently dropped (competitor names, GBP link, audit concern, branding
// brief, requested sections, calculator inputs). Now folded into PROJECT_DESCRIPTION, labelled.
const DETAIL_FIELDS = [
  ["concern", "Main concern"], ["gbp_url", "Google Business Profile"], ["competitors", "Competitors"],
  ["requested_sections", "Requested sections"], ["style", "Style"], ["colours", "Colours"],
  ["objective", "Objective"], ["goal", "Main goal"], ["has_website", "Has a website"], ["has_gbp", "Has a Google Business Profile"],
  ["message", "Message"], ["scenario", "Calculator inputs"], ["preliminary_score", "Instant check result"],
];
function buildDetails(body) {
  const lines = [];
  const own = clean(body.project_description, 2000);
  if (own) lines.push(own);
  for (const [key, label] of DETAIL_FIELDS) {
    const v = clean(body[key], 600);
    if (v) lines.push(`${label}: ${v}`);
  }
  return lines.join("\n").slice(0, 2000);
}

function buildPayload(body, req) {
  const { first, last } = splitName(clean(body.name, 160));
  const leadSource = clean(body.source || body.offer || body.form_type, 80);
  return {
    submission_id: clean(body.submission_id, 100),
    form_type: normalizeFormType(clean(body.form_type, 80) || leadSource),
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
    project_description: buildDetails(body),
    scenario: clean(body.scenario, 400), // calculator inputs; lib/lead-emails.js re-parses the numbers only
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

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function buildBrevoAttributes(payload) {
  const attributes = {};
  for (const [payloadKey, brevoKey] of Object.entries(BREVO_ATTRIBUTE_MAP)) {
    const value = payload[payloadKey];
    if (value === "" || value === undefined || value === null) continue;
    // Consent is only ever WRITTEN as true. An unticked box on a later form is not a withdrawal
    // (CASL: consent stands until withdrawn), and writing false here would overwrite a contact's
    // earlier consent — and, via the Brevo contactUpdated webhook (api/brevo-webhook.js), pull
    // them out of their workflow. Withdrawal happens only via unsubscribe/spam, an explicit
    // MARKETING_CONSENT=false set in Brevo, or scripts/withdraw-consent.mjs.
    if (payloadKey === "marketing_consent" && value !== true) continue;
    attributes[brevoKey] = value;
  }
  return attributes;
}

function buildBrevoListIds(payload) {
  const ids = new Set([BREVO_LIST_IDS["All Website Leads"]]);
  const previewPage = isPreviewPageForm(payload.form_type);
  const segmentList = previewPage ? "Free Website Preview Leads" : BREVO_FORM_TYPE_TO_LIST[payload.form_type];
  if (segmentList && BREVO_LIST_IDS[segmentList]) ids.add(BREVO_LIST_IDS[segmentList]);
  if (payload.marketing_consent) {
    const optedInList = previewPage ? "Free Website Preview Leads (Opted In)" : BREVO_FORM_TYPE_TO_OPTED_IN_LIST[payload.form_type];
    if (optedInList && BREVO_LIST_IDS[optedInList]) ids.add(BREVO_LIST_IDS[optedInList]);
  }
  return [...ids];
}

// One automatic retry on a transient failure (timeout/network/5xx) — not for 4xx, which a retry
// wouldn't fix. Distinct from the client's own "Try again" button, which needs a person to click it.
async function withOneRetry(attempt) {
  const first = await attempt();
  if (first.ok || (first.status && first.status < 500)) return first;
  return attempt();
}

// Best-effort, never fatal to the lead-capture response: if any of this fails, we log and move on
// rather than tell the visitor their submission failed over a secondary CRM enrichment step.
// Dedup strategy: a DEAL_ID attribute written onto the contact once a deal exists for it — avoids
// listing/scanning all deals on every request (see brevo-setup/README.md for why that doesn't scale).
function brevoHeaders(apiKey) {
  return { "api-key": apiKey, accept: "application/json", "content-type": "application/json" };
}

// One read of the just-upserted contact, shared by the deal and confirmation steps. Returns null
// on any failure — both callers then skip rather than risk a duplicate.
async function fetchContact(email, apiKey) {
  try {
    const res = await fetchWithTimeout(`https://api.brevo.com/v3/contacts/${encodeURIComponent(email)}`, { headers: brevoHeaders(apiKey) }, DEAL_TIMEOUT_MS);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

async function maybeCreateDeal(payload, apiKey, contact) {
  if (!isDealWorthy(payload.form_type)) return;
  const headers = brevoHeaders(apiKey);
  const encodedEmail = encodeURIComponent(payload.email);
  try {
    if (!contact) return; // can't confirm contact id/dedup state — skip rather than risk a duplicate
    if (contact.attributes && contact.attributes.DEAL_ID) return; // already has one — don't duplicate

    // No pipeline/deal_stage passed: confirmed live 2026-12-02 that Brevo's API rejects those as
    // deal attribute keys ("Invalid attribute: pipeline passed") — omitting them entirely still
    // lands the deal in the only pipeline's first stage by default, which is exactly what we want.
    const dealName = payload.business_name || payload.email;
    const dealRes = await fetchWithTimeout("https://api.brevo.com/v3/crm/deals", {
      method: "POST", headers,
      body: JSON.stringify({ name: dealName, attributes: {}, linkedContactsIds: [contact.id] }),
    }, DEAL_TIMEOUT_MS);
    if (!dealRes.ok) { console.log(JSON.stringify({ at: new Date().toISOString(), warn: "deal_create_failed", status: dealRes.status, body: await dealRes.text() })); return; }
    const deal = await dealRes.json();
    await fetchWithTimeout(`https://api.brevo.com/v3/contacts/${encodedEmail}`, {
      method: "PUT", headers, body: JSON.stringify({ attributes: { DEAL_ID: deal.id } }),
    }, DEAL_TIMEOUT_MS);
  } catch (err) {
    console.log(JSON.stringify({ at: new Date().toISOString(), warn: "deal_create_error", message: err && err.message }));
  }
}

async function syncToBrevo(payload) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, status: 500, reason: "not_configured" };

  const body = {
    email: payload.email,
    attributes: buildBrevoAttributes(payload),
    listIds: buildBrevoListIds(payload),
    updateEnabled: true,
  };

  const result = await withOneRetry(async () => {
    try {
      const res = await fetchWithTimeout("https://api.brevo.com/v3/contacts", {
        method: "POST",
        headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(body),
      }, BREVO_TIMEOUT_MS);
      return { ok: res.ok, status: res.status, reason: res.ok ? "ok" : "brevo_error" };
    } catch (err) {
      const timedOut = err && err.name === "AbortError";
      return { ok: false, status: timedOut ? 504 : 502, reason: timedOut ? "timeout" : "network" };
    }
  });

  if (result.ok) {
    const kind = leadEmailKind(payload.form_type);
    const needsContact = isDealWorthy(payload.form_type) || kindEnabled(kind);
    const contact = needsContact ? await fetchContact(payload.email, apiKey) : null;
    // Prospect email first (time-sensitive), then the owner's task, then the deal. None of these
    // can change `result`: the lead is already saved, so a failure here never loses it.
    result.confirmation = (await sendLeadEmail(kind, payload, apiKey, contact)).reason;
    if (leadEmailsOn() && MANUAL_FULFILMENT_KINDS.has(kind) && result.confirmation !== "duplicate") {
      // The owner task goes out FIRST and synchronously, so the owner always hears about the request
      // even if the background audit below times out or fails.
      result.task = (await sendOwnerTask(kind, payload, apiKey)).reason;
      if ((kind === "website_audit" || kind === "visibility_assessment") && payload.existing_website) {
        // Automated first-pass audit -> draft note in Brevo -> separate "draft ready" email with a
        // signed review link (lib/site-audit.js, api/review.js). Runs after the response (waitUntil),
        // bounded by maxDuration in vercel.json.
        result.audit = startAuditDraft(payload, apiKey, contact, kind);
      }
    }
    await maybeCreateDeal(payload, apiKey, contact);
  }
  return result;
}

async function forwardToMake(payload) {
  const webhookUrl = process.env.MAKE_WEBHOOK_URL;
  if (!webhookUrl) {
    return { ok: false, status: 500, reason: "not_configured" };
  }
  return withOneRetry(async () => {
    try {
      const res = await fetchWithTimeout(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }, MAKE_TIMEOUT_MS);
      return { ok: res.ok, status: res.status, reason: res.ok ? "ok" : "make_error" };
    } catch (err) {
      const timedOut = err && err.name === "AbortError";
      return { ok: false, status: timedOut ? 504 : 502, reason: timedOut ? "timeout" : "network" };
    }
  });
}

// Brevo-direct is primary; Make.com is the rollback path, used automatically only when
// BREVO_API_KEY isn't configured — see the file-level comment.
async function syncLead(payload) {
  if (process.env.BREVO_API_KEY) return syncToBrevo(payload);
  return forwardToMake(payload);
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
  const result = await syncLead(payload);

  // Privacy-conscious logging: structural metadata only, never name/email/phone/message content.
  console.log(JSON.stringify({
    at: new Date().toISOString(),
    form_type: payload.form_type,
    ok: result.ok,
    status: result.status,
    reason: result.reason,
    confirmation: result.confirmation,
    task: result.task,
    audit: result.audit,
  }));

  const responseStatus = result.ok ? 200 : (result.status >= 400 && result.status < 600 ? result.status : 502);
  const responseBody = result.ok ? { ok: true } : { ok: false, error: result.reason };

  if (submissionId) {
    seenSubmissions.set(submissionId, { status: responseStatus, body: responseBody, at: Date.now() });
  }

  respond(responseStatus, responseBody);
}
