// Automatic emails sent by the backend (transactional, so they go regardless of marketing consent:
// the person asked for this exact thing). Two kinds:
//   * confirmations — "we got it, here's when you'll have it" (personalised work a person reviews)
//   * deliverables  — the thing itself, sent immediately (Playbook link, calculator results)
//
// Abuse safety: these go to whatever address is typed into a public form, so nothing free-text is
// ever echoed into an email except a sanitised first name (letters only, max 30). Calculator results
// are RECOMPUTED here from the numbers in the scenario string, never copied from it.
//
// Dedup: each send is marked on the contact BEFORE sending (so a double submit sees the mark) and
// unmarked if the send fails (so a real retry still gets it).
//   preview -> PREVIEW_CONFIRMATION_SENT (ISO), 7 days      (unchanged from the original rollout)
//   others  -> LEAD_EMAILS_SENT (JSON {kind: ISO}), per-kind window below
//
// Switches (Vercel env): PREVIEW_CONFIRMATION_MODE = all | non_consent | off (preview only)
//                        LEAD_EMAILS_MODE = on | off  (every other kind + owner task emails)
import { BUSINESS_ADDRESS } from "./email-brand.js";

export const LEAD_EMAIL_TEMPLATES = {
  // ids from brevo-setup/email-templates.json -> transactional.* (created by setup.mjs)
  preview: 70, website_audit: 76, local_seo_audit: 77, directory_scan: 78, competitor_analysis: 79,
  branding_preview: 80, growth_assessment: 81, growth_playbook: 82, calculator: 83, missed_call_calculator: 84,
  consultation: 85, visibility_assessment: 86,
};

const DAY = 24 * 60 * 60_000;
const DEDUP_WINDOW_MS = {
  preview: 7 * DAY, website_audit: 7 * DAY, visibility_assessment: 7 * DAY, local_seo_audit: 7 * DAY, directory_scan: 7 * DAY,
  competitor_analysis: 7 * DAY, branding_preview: 7 * DAY, growth_assessment: 7 * DAY,
  growth_playbook: DAY,
  // A new calculation with different numbers deserves a new email; this only stops double clicks.
  calculator: 10 * 60_000, missed_call_calculator: 10 * 60_000,
};
// Kinds where a person still has to do the work: the owner gets a task email for each.
export const MANUAL_FULFILMENT_KINDS = new Set(["preview", "website_audit", "visibility_assessment", "local_seo_audit", "directory_scan", "competitor_analysis", "branding_preview", "growth_assessment"]);
const TIMEOUT_MS = 5000;

export function previewMode() {
  const m = (process.env.PREVIEW_CONFIRMATION_MODE || "").trim().toLowerCase();
  return m === "all" || m === "non_consent" ? m : "off";
}
export function leadEmailsOn() {
  return (process.env.LEAD_EMAILS_MODE || "").trim().toLowerCase() === "on";
}
export function kindEnabled(kind) {
  if (!kind) return false;
  return kind === "preview" ? previewMode() !== "off" : leadEmailsOn();
}

// Letters (any language), spaces, hyphens, apostrophes, periods; anything else (URLs, digits,
// symbols) means it's not a name we'll put in an email, so fall back to the template's "there".
export function safeFirstName(value) {
  const v = String(value || "").trim();
  if (!v || v.length > 30) return "";
  return /^[\p{L}][\p{L}\p{M} .'’-]*$/u.test(v) ? v : "";
}

const money = (n) => "$" + Math.round(n).toLocaleString("en-CA");
const num = (n) => Math.round(n).toLocaleString("en-CA");
const pick = (s, re) => { const m = String(s || "").match(re); return m ? Number(m[1]) : NaN; };
const ok = (...xs) => xs.every((x) => Number.isFinite(x) && x >= 0 && x < 1e9);

// Mirrors src/tools/missed-call-calculator (same formulas, same rounding).
export function missedCallParams(scenario) {
  const c = pick(scenario, /Monthly calls:\s*([\d.]+)/), mr = pick(scenario, /missed:\s*([\d.]+)%/),
    gr = pick(scenario, /genuine:\s*([\d.]+)%/), cr = pick(scenario, /close rate:\s*([\d.]+)%/), job = pick(scenario, /job value:\s*\$([\d.]+)/);
  if (!ok(c, mr, gr, cr, job) || mr > 100 || gr > 100 || cr > 100) return null;
  const revMonthly = c * (mr / 100) * (gr / 100) * (cr / 100) * job;
  return { CALLS: num(c), MISSED_PCT: Math.round(mr) + "%", GENUINE_PCT: Math.round(gr) + "%", CLOSE_PCT: Math.round(cr) + "%", JOB_VALUE: money(job), MONTHLY: money(revMonthly), ANNUAL: money(revMonthly * 12) };
}

// Mirrors src/tools/website-opportunity-calculator.
export function websiteCalcParams(scenario) {
  const v = pick(scenario, /Visitors:\s*([\d.]+)/), cr = pick(scenario, /current rate:\s*([\d.]+)%/),
    tr = pick(scenario, /target rate:\s*([\d.]+)%/), close = pick(scenario, /close rate:\s*([\d.]+)%/), job = pick(scenario, /job value:\s*\$([\d.]+)/);
  if (!ok(v, cr, tr, close, job) || cr > 100 || tr > 100 || close > 100) return null;
  const diffMonthly = (v * (tr / 100) - v * (cr / 100)) * (close / 100) * job;
  const pct = (x) => x.toFixed(1) + "%";
  return { VISITORS: num(v), CURRENT_RATE: pct(cr), TARGET_RATE: pct(tr), CLOSE_RATE: Math.round(close) + "%", JOB_VALUE: money(job), MONTHLY_DIFF: money(diffMonthly), ANNUAL_DIFF: money(diffMonthly * 12) };
}

export function paramsFor(kind, payload) {
  const base = { FIRSTNAME: safeFirstName(payload.first_name) };
  if (kind === "calculator") { const p = websiteCalcParams(payload.scenario); return p ? { ...base, ...p } : null; }
  if (kind === "missed_call_calculator") { const p = missedCallParams(payload.scenario); return p ? { ...base, ...p } : null; }
  return base;
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetch(url, { ...options, signal: controller.signal }); } finally { clearTimeout(t); }
}

function readSentMap(attrs) {
  try { const m = JSON.parse(attrs.LEAD_EMAILS_SENT || "{}"); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; } catch (e) { return {}; }
}

// Returns { sent, reason }. Never throws; never affects lead capture.
export async function sendLeadEmail(kind, payload, apiKey, contact) {
  if (!kindEnabled(kind)) return { sent: false, reason: "not_applicable" };
  if (kind === "preview" && previewMode() === "non_consent" && payload.marketing_consent) return { sent: false, reason: "workflow_handles_consenting" };
  if (!contact) return { sent: false, reason: "contact_unreadable" };
  const params = paramsFor(kind, payload);
  if (!params) return { sent: false, reason: "scenario_unparseable" };

  const attrs = contact.attributes || {};
  const now = new Date().toISOString();
  let mark, unmark;
  if (kind === "preview") {
    const last = Date.parse(attrs.PREVIEW_CONFIRMATION_SENT || "");
    if (!Number.isNaN(last) && Date.now() - last < DEDUP_WINDOW_MS.preview) return { sent: false, reason: "duplicate" };
    mark = { PREVIEW_CONFIRMATION_SENT: now };
    if (!attrs.PREVIEW_STATUS) mark.PREVIEW_STATUS = "requested"; // never overwrite in_progress/delivered
    unmark = { PREVIEW_CONFIRMATION_SENT: "" };
  } else {
    const map = readSentMap(attrs);
    const last = Date.parse(map[kind] || "");
    if (!Number.isNaN(last) && Date.now() - last < (DEDUP_WINDOW_MS[kind] || 7 * DAY)) return { sent: false, reason: "duplicate" };
    mark = { LEAD_EMAILS_SENT: JSON.stringify({ ...map, [kind]: now }) };
    unmark = { LEAD_EMAILS_SENT: JSON.stringify(map) };
  }

  const headers = { "api-key": apiKey, accept: "application/json", "content-type": "application/json" };
  const contactUrl = `https://api.brevo.com/v3/contacts/${encodeURIComponent(payload.email)}`;
  const restore = () => fetchWithTimeout(contactUrl, { method: "PUT", headers, body: JSON.stringify({ attributes: unmark }) }).catch(() => {});
  try {
    const markRes = await fetchWithTimeout(contactUrl, { method: "PUT", headers, body: JSON.stringify({ attributes: mark }) });
    if (!markRes.ok) return { sent: false, reason: "mark_failed" };
    const sendRes = await fetchWithTimeout("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers,
      body: JSON.stringify({
        templateId: LEAD_EMAIL_TEMPLATES[kind],
        to: [{ email: payload.email, ...(params.FIRSTNAME ? { name: params.FIRSTNAME } : {}) }],
        params,
        tags: [kind === "preview" ? "preview-confirmation" : `lead-email-${kind}`],
      }),
    });
    if (sendRes.ok) return { sent: true, reason: "sent" };
    await restore();
    return { sent: false, reason: "send_failed_" + sendRes.status };
  } catch (err) {
    await restore();
    return { sent: false, reason: "send_error" };
  }
}

// ---------- Owner task emails (internal) ----------
// One email to the owner per request that needs a person: what was asked for, by when, and every
// detail the prospect gave. HTML-escaped (this one DOES contain the prospect's free text).
const DUE = { visibility_assessment: "2 business days", preview: "1 business day", website_audit: "1 business day", local_seo_audit: "1 business day", competitor_analysis: "1 business day", directory_scan: "2 business days", branding_preview: "2 business days", growth_assessment: "3 business days" };
const LABEL = { visibility_assessment: "Online visibility report", preview: "Homepage preview", website_audit: "Website audit", local_seo_audit: "Local visibility scorecard", directory_scan: "Directory scan", competitor_analysis: "Competitor analysis", branding_preview: "Brand preview", growth_assessment: "Digital growth assessment" };
export const OWNER_EMAIL = () => process.env.OWNER_EMAIL || "levi@webconvertpro.com";

export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function ownerTaskHtml(kind, payload, extraHtml = "") {
  const rows = [
    ["Name", payload.full_name], ["Email", payload.email], ["Phone", payload.phone], ["Business", payload.business_name],
    ["Trade", payload.industry], ["Area", payload.business_location], ["Website", payload.existing_website],
    ["Details", payload.project_description], ["Marketing consent", payload.marketing_consent ? "yes" : "no"],
    ["Form", payload.form_type], ["Page", payload.landing_page_url], ["UTM", [payload.utm_source, payload.utm_medium, payload.utm_campaign].filter(Boolean).join(" / ")],
  ].filter(([, v]) => v);
  return `<p><strong>${esc(LABEL[kind] || kind)}</strong> requested. Promised turnaround: <strong>${esc(DUE[kind] || "see page")}</strong>. The prospect has already had an automatic confirmation.</p>
<table cellpadding="6" style="border-collapse:collapse;font-size:14px">${rows.map(([k, v]) => `<tr><td style="color:#64748B;vertical-align:top">${esc(k)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table>
${extraHtml}
<p style="color:#64748B;font-size:12px">Internal notification from webconvertpro.com · ${esc(BUSINESS_ADDRESS)}</p>`;
}

export async function sendOwnerTask(kind, payload, apiKey, extraHtml = "", opts = {}) {
  if (!leadEmailsOn() || !MANUAL_FULFILMENT_KINDS.has(kind)) return { sent: false, reason: "not_applicable" };
  try {
    const res = await fetchWithTimeout("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        sender: { name: "WebConvertPro website", email: "levi@webconvertpro.com" },
        to: [{ email: OWNER_EMAIL() }],
        replyTo: { email: payload.email },
        subject: (opts.subject || `New ${LABEL[kind] || kind} request: ${payload.business_name || payload.full_name || payload.email}`).slice(0, 150),
        htmlContent: ownerTaskHtml(kind, payload, extraHtml),
        tags: ["owner-task"],
      }),
    });
    return { sent: res.ok, reason: res.ok ? "sent" : "failed_" + res.status };
  } catch (err) {
    return { sent: false, reason: "error" };
  }
}
