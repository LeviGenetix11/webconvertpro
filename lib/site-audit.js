// Automated first-pass website audit -> draft -> human review -> send.
//
// Facts only. Every finding comes from the prospect's real homepage HTML (fetched once) or from
// Google PageSpeed Insights (only when PAGESPEED_API_KEY is set; otherwise performance is reported
// as "not measured", never estimated). Nothing is scored by guesswork, and there are no rankings.
//
// Flow: submit-lead (website_audit with a URL) -> startAuditDraft() runs after the response
// (waitUntil) -> audit -> draft saved as a Brevo CRM note on the contact (existing infrastructure,
// visible in Brevo) -> owner gets a task email with a signed review link -> api/review.js shows
// the draft, lets the owner untick anything wrong and add a personal note -> only then is the
// report emailed to the prospect.
import { waitUntil } from "./wait-until.js";
import { safeGet, normalizeUrl, checkRobots, isPrivateIp as isPrivateAddr } from "./safe-fetch.js";
import { isIP as isIPAddr } from "node:net";
import { createHmac, timingSafeEqual } from "node:crypto";
import { sendOwnerTask, esc } from "./lead-emails.js";

const FETCH_TIMEOUT_MS = 10_000;
const PSI_TIMEOUT_MS = 45_000;
const MAX_HTML_BYTES = 2_000_000;
export const NOTE_MARKER = "---WCP-AUDIT-DATA---";
const REVIEW_TTL_MS = 14 * 24 * 60 * 60_000;

// ---------- SSRF-safe fetch: see lib/safe-fetch.js (connect-time IP checks, re-validated redirects) ----------
export { normalizeUrl, isPrivateIp } from "./safe-fetch.js";

async function safeFetch(url) {
  const res = await safeGet(url, { timeoutMs: FETCH_TIMEOUT_MS, maxBytes: MAX_HTML_BYTES });
  return { finalUrl: res.finalUrl, status: res.status, html: res.body, bytes: Buffer.byteLength(res.body), redirects: res.redirects };
}

// ---------- HTML checks (facts read from the page) ----------
const attr = (tag, name) => { const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")); return m ? (m[2] ?? m[3] ?? m[4] ?? "") : null; };
const metaContent = (html, key, val) => { for (const m of html.matchAll(/<meta\b[^>]*>/gi)) { if ((attr(m[0], key) || "").toLowerCase() === val) return attr(m[0], "content"); } return null; };
const text = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export function analyzeHtml(html, { finalUrl, requestedUrl, status }) {
  const f = [];
  const add = (key, label, statusVal, detail) => f.push({ key, label, status: statusVal, detail });
  if (status >= 400) { add("reachable", "Homepage loads", "improve", `Your homepage returned an error (HTTP ${status}) when we visited it.`); return f; }

  const https = finalUrl.protocol === "https:";
  add("https", "Secure connection (HTTPS)", https ? "good" : "improve", https ? "Your site loads over a secure HTTPS connection." : "Your site loads without HTTPS. Browsers mark it \"Not secure\", which puts visitors off.");
  if (requestedUrl.protocol === "http:" && https) add("https_redirect", "HTTP redirects to HTTPS", "good", "Visitors who type the plain http:// address are sent to the secure version.");

  const viewport = metaContent(html, "name", "viewport");
  add("viewport", "Mobile-friendly setup", viewport && /width\s*=\s*device-width/i.test(viewport) ? "good" : "improve",
    viewport && /width\s*=\s*device-width/i.test(viewport) ? "The page is set up to scale to phone screens." : "The page has no mobile viewport setting, so phones will likely show a shrunken desktop page.");

  const title = text((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  if (!title) add("title", "Page title", "improve", "There's no page title. It's the blue headline Google shows in search results.");
  else add("title", "Page title", title.length >= 20 && title.length <= 65 ? "good" : "improve",
    `Your title is "${title.slice(0, 90)}" (${title.length} characters).` + (title.length > 65 ? " Google usually cuts titles off around 60 characters." : title.length < 20 ? " It's short, so there's room to add your trade and city." : ""));

  const desc = metaContent(html, "name", "description");
  if (!desc) add("meta_description", "Search description", "improve", "There's no meta description, so Google picks a snippet of page text for your search listing.");
  else add("meta_description", "Search description", desc.length >= 70 && desc.length <= 160 ? "good" : "improve", `Your description is ${desc.length} characters.` + (desc.length > 160 ? " Google usually trims descriptions past about 155 characters." : desc.length < 70 ? " It's short, so there's room to say what you do and where." : ""));

  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1])).filter(Boolean);
  add("h1", "Main heading", h1s.length === 1 ? "good" : "improve", h1s.length === 0 ? "There's no main (H1) heading on the page." : h1s.length === 1 ? `Your main heading is "${h1s[0].slice(0, 90)}".` : `There are ${h1s.length} main (H1) headings. One clear heading is easier for visitors and Google to read.`);

  const tel = /href\s*=\s*["']tel:/i.test(html);
  add("tel_link", "Tap-to-call phone number", tel ? "good" : "improve", tel ? "Phone visitors can tap your number to call you." : "We didn't find a tap-to-call phone link. On a phone, that's the fastest way for a homeowner to reach you.");

  const ldTypes = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk); if (o["@type"]) ldTypes.push(...[].concat(o["@type"])); if (o["@graph"]) walk(o["@graph"]); }; walk(JSON.parse(m[1])); } catch (e) {}
  }
  const local = ldTypes.some((t) => /LocalBusiness|Contractor|Plumber|Electrician|Roofing|HVAC|HomeAndConstruction|GeneralContractor|HousePainter|Locksmith|MovingCompany|ProfessionalService/i.test(t));
  add("local_schema", "Local business details for Google", local ? "good" : "improve", local ? `The page tells Google it's a local business (${[...new Set(ldTypes)].slice(0, 3).join(", ")}).` : "The page has no LocalBusiness structured data, which helps Google connect your site to your business details and service area.");

  const noindex = (metaContent(html, "name", "robots") || "").toLowerCase().includes("noindex");
  if (noindex) add("noindex", "Visible to Google", "improve", "The page tells search engines not to index it (noindex), so it won't appear in Google.");

  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  if (imgs.length) { const missing = imgs.filter((t) => attr(t, "alt") === null).length; add("img_alt", "Image descriptions", missing === 0 ? "good" : "improve", missing === 0 ? `All ${imgs.length} images have descriptions (alt text).` : `${missing} of ${imgs.length} images have no description (alt text), which screen readers and Google rely on.`); }

  const og = metaContent(html, "property", "og:image");
  add("og_image", "Link preview image", og ? "good" : "improve", og ? "Links to your site shared on Facebook or by text show a preview image." : "There's no preview image set, so links to your site shared on social media or by text show up plain.");

  const kb = Math.round(Buffer.byteLength(html) / 1024);
  add("html_size", "Page code size", "info", `The homepage HTML is ${kb} KB (images and scripts not included).`);
  return f;
}

// ---------- PageSpeed Insights (real measurements; optional) ----------
export async function pageSpeed(url) {
  const key = process.env.PAGESPEED_API_KEY;
  if (!key) return { measured: false, reason: "no_api_key" };
  const q = new URLSearchParams({ url, strategy: "mobile", key });
  ["performance", "seo", "accessibility"].forEach((c) => q.append("category", c));
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), PSI_TIMEOUT_MS);
  try {
    const res = await fetch("https://www.googleapis.com/pagespeedonline/v5/runPagespeed?" + q, { signal: controller.signal });
    if (!res.ok) return { measured: false, reason: "psi_" + res.status };
    const j = await res.json();
    const cat = j.lighthouseResult.categories, a = j.lighthouseResult.audits;
    const score = (c) => (cat[c] && typeof cat[c].score === "number" ? Math.round(cat[c].score * 100) : null);
    return { measured: true, performance: score("performance"), seo: score("seo"), accessibility: score("accessibility"),
      lcp: a["largest-contentful-paint"] && a["largest-contentful-paint"].displayValue, cls: a["cumulative-layout-shift"] && a["cumulative-layout-shift"].displayValue };
  } catch (e) { return { measured: false, reason: "psi_error" }; } finally { clearTimeout(t); }
}

export function speedFindings(psi) {
  if (!psi.measured) return [{ key: "speed", label: "Mobile speed", status: "info", detail: "Mobile speed wasn't measured automatically for this report." }];
  const out = [];
  if (psi.performance != null) out.push({ key: "speed", label: "Mobile speed score (Google PageSpeed)", status: psi.performance >= 90 ? "good" : "improve", detail: `Google's PageSpeed test scored your homepage ${psi.performance}/100 on mobile${psi.lcp ? `, with the main content appearing after ${psi.lcp}` : ""}.` });
  if (psi.seo != null) out.push({ key: "psi_seo", label: "Basic SEO checks (Google PageSpeed)", status: psi.seo >= 90 ? "good" : "improve", detail: `Google's automated SEO checks scored ${psi.seo}/100.` });
  if (psi.accessibility != null) out.push({ key: "psi_a11y", label: "Accessibility checks (Google PageSpeed)", status: psi.accessibility >= 90 ? "good" : "improve", detail: `Google's automated accessibility checks scored ${psi.accessibility}/100.` });
  return out;
}

// Distinguish "points at a private/internal host" from "not a valid address" for clearer owner emails.
function looksPrivate(raw) {
  try {
    const s = String(raw || "").trim();
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : "https://" + s);
    const h = u.hostname.replace(/^\[|\]$/g, "");
    return isIPAddr(h) ? isPrivateAddr(h) : /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/i.test(h);
  } catch (e) { return false; }
}

// opts.psi=false skips Google PageSpeed (used by the instant check: faster, and never spends API quota).
// PAGESPEED_MODE=off disables PageSpeed everywhere (emergency switch).
export async function runSiteAudit(rawUrl, opts = {}) {
  const url = normalizeUrl(rawUrl);
  if (!url) return { ok: false, error: looksPrivate(rawUrl) ? "blocked_address" : "invalid_url", findings: [] };
  // Respect the site's robots.txt for our user agent before fetching anything else.
  const robots = await checkRobots(url);
  if (!robots.allowed) return { ok: false, error: "robots_disallowed", url: url.href, findings: [] };
  let page;
  try { page = await safeFetch(url); } catch (e) { return { ok: false, error: e.code === "EPRIVATE" || e.message === "private_address" ? "blocked_address" : e.code === "EREDIRECT" ? "unsafe_redirect" : "unreachable", url: url.href, findings: [] }; }
  const findings = analyzeHtml(page.html, { finalUrl: page.finalUrl, requestedUrl: url, status: page.status });
  const psiAllowed = opts.psi !== false && (process.env.PAGESPEED_MODE || "").toLowerCase() !== "off";
  const psi = page.status >= 400 ? { measured: false, reason: "page_error" } : psiAllowed ? await pageSpeed(page.finalUrl.href) : { measured: false, reason: "skipped" };
  const all = [...findings, ...speedFindings(psi)];
  return { ok: true, url: page.finalUrl.href, findings: all, psi, score: scoreFindings(all), auditedAt: new Date().toISOString() };
}

// ---------- Review links ----------
export function reviewToken(noteId, email, exp, secret = process.env.CRON_SECRET) {
  if (!secret) return null;
  return createHmac("sha256", secret).update(`review:${noteId}:${String(email).toLowerCase()}:${exp}`).digest("hex");
}
export function verifyReviewToken(noteId, email, exp, token, secret = process.env.CRON_SECRET) {
  const expected = reviewToken(noteId, email, exp, secret);
  if (!expected || typeof token !== "string" || token.length !== expected.length) return false;
  if (!Number(exp) || Number(exp) < Date.now()) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}
export function reviewUrl(noteId, email, base = "https://webconvertpro.com") {
  const exp = Date.now() + REVIEW_TTL_MS;
  return `${base}/api/review?${new URLSearchParams({ n: noteId, e: email, x: String(exp), t: reviewToken(noteId, email, exp) })}`;
}

export function noteText(audit, payload) {
  const lines = [`Website audit draft (automated, NOT yet sent) for ${payload.business_name || payload.email}`, `Site: ${audit.url}`, ""];
  for (const f of audit.findings) lines.push(`[${f.status}] ${f.label}: ${f.detail}`);
  const data = { v: 1, email: payload.email, firstName: payload.first_name || "", business: payload.business_name || "", url: audit.url, auditedAt: audit.auditedAt, findings: audit.findings };
  return `${lines.join("\n")}\n\n${NOTE_MARKER}\n${JSON.stringify(data)}`;
}
export function parseNote(text) {
  const i = String(text || "").indexOf(NOTE_MARKER);
  if (i < 0) return null;
  try { return JSON.parse(text.slice(i + NOTE_MARKER.length).trim()); } catch (e) { return null; }
}

async function brevo(apiKey, method, path, body) {
  const res = await fetch(`https://api.brevo.com/v3${path}`, { method, headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${t.slice(0, 150)}`);
  return t ? JSON.parse(t) : {};
}

// Full pipeline for one request. Never throws (it runs after the response has been sent).
export async function buildAuditDraft(payload, apiKey, contact, kind = "website_audit") {
  try {
    const audit = await runSiteAudit(payload.existing_website);
    if (!audit.ok) {
      const why = { invalid_url: "the website address doesn't look valid", blocked_address: "the address points to a private or internal network, so it was not fetched", robots_disallowed: "the site's robots.txt asks automated tools not to fetch it", unsafe_redirect: "the site redirected to an unsafe or private address" }[audit.error] || "the site couldn't be reached";
      await sendOwnerTask(kind, payload, apiKey, `<p><strong>Automated audit didn't run:</strong> ${esc(why)} (${esc(payload.existing_website)}). Do this one by hand, or reply to the prospect to check the address.</p>`, { subject: `Audit didn't run, review by hand: ${payload.business_name || payload.full_name || payload.email}` });
      return "audit_failed_" + audit.error;
    }
    const contactId = contact && contact.id;
    if (!contactId) {
      await sendOwnerTask(kind, payload, apiKey, `<p><strong>Automated audit ran but couldn't be saved</strong> (no contact id). Findings:</p>${findingsHtml(audit.findings)}`);
      return "audit_unsaved";
    }
    const note = await brevo(apiKey, "POST", "/crm/notes", { text: noteText(audit, payload), contactIds: [contactId] });
    const link = reviewUrl(note.id, payload.email);
    await sendOwnerTask(kind, payload, apiKey,
      `<p><strong>An automated first-pass audit is ready for your review.</strong> Nothing has been sent to the prospect. Open the review page to untick anything that's wrong, add a personal note, and send.</p>
<p><a href="${esc(link)}" style="display:inline-block;padding:10px 18px;background:#1769D2;color:#fff;border-radius:6px;text-decoration:none;font-weight:700">Review and send the audit</a></p>
${findingsHtml(audit.findings)}
<p style="color:#64748B;font-size:12px">Draft saved as a note on the contact in Brevo. Link expires in 14 days.${audit.psi && audit.psi.measured ? "" : " Mobile speed wasn't measured (set PAGESPEED_API_KEY to include Google PageSpeed results)."}</p>`, { subject: `Audit draft ready to review: ${payload.business_name || payload.full_name || payload.email}` });
    return "audit_draft_ready";
  } catch (err) {
    console.log(JSON.stringify({ at: new Date().toISOString(), job: "site-audit", error: err.message }));
    await sendOwnerTask(kind, payload, apiKey, `<p><strong>Automated audit failed</strong> (${esc(err.message.slice(0, 120))}). Do this one by hand.</p>`).catch(() => {});
    return "audit_error";
  }
}

export function findingsHtml(findings, { checkboxes = false } = {}) {
  const icon = { good: "✓", improve: "!", info: "i" };
  const colour = { good: "#15803D", improve: "#B45309", info: "#64748B" };
  return `<table cellpadding="6" style="border-collapse:collapse;font-size:14px;width:100%">${findings.map((f) => `<tr style="border-top:1px solid #E2E8F0">${checkboxes ? `<td style="vertical-align:top"><input type="checkbox" name="include" value="${esc(f.key)}" checked aria-label="Include ${esc(f.label)}"></td>` : ""}<td style="vertical-align:top;color:${colour[f.status] || "#64748B"};font-weight:700">${icon[f.status] || "i"}</td><td><strong>${esc(f.label)}</strong><br>${esc(f.detail)}</td></tr>`).join("")}</table>`;
}

// Starts the pipeline without holding up the form response. Returns a short status for the log.
export function startAuditDraft(payload, apiKey, contact, kind = "website_audit") {
  const p = buildAuditDraft(payload, apiKey, contact, kind);
  try { waitUntil(p); } catch (e) { /* outside Vercel (tests): the promise still runs */ }
  return "audit_queued";
}

// ---------- Scoring (documented on /visibility-report-methodology/) ----------
// Website basics score: the share of AUTOMATED checks that passed, weighted by category.
// Only checks that were actually assessed count. "info" findings and anything not measured
// (e.g. speed without a PageSpeed key) are excluded, never scored as failures. If a category
// has no assessed checks, its weight is redistributed. If nothing was assessed, the score is null.
// It is NOT a Google metric and does not cover Google Business Profile, reviews or competitors:
// those are reviewed by a person for the full report.
export const SCORE_CATEGORIES = [
  { id: "search", name: "Search visibility", weight: 40, keys: ["title", "meta_description", "h1", "local_schema", "noindex", "img_alt", "og_image", "psi_seo"] },
  { id: "mobile", name: "Mobile and contact", weight: 25, keys: ["viewport", "tel_link", "psi_a11y"] },
  { id: "speed", name: "Speed (Google PageSpeed)", weight: 20, keys: ["speed"] },
  { id: "trust", name: "Trust and security", weight: 15, keys: ["reachable", "https", "https_redirect"] },
];

export function scoreFindings(findings) {
  const byKey = new Map((findings || []).map((f) => [f.key, f]));
  const categories = SCORE_CATEGORIES.map((c) => {
    const assessed = c.keys.map((k) => byKey.get(k)).filter((f) => f && (f.status === "good" || f.status === "improve"));
    const passed = assessed.filter((f) => f.status === "good").length;
    return { id: c.id, name: c.name, weight: c.weight, assessed: assessed.length, passed, score: assessed.length ? Math.round((100 * passed) / assessed.length) : null };
  });
  const scored = categories.filter((c) => c.score !== null);
  const weightSum = scored.reduce((s, c) => s + c.weight, 0);
  const score = weightSum ? Math.round(scored.reduce((s, c) => s + c.score * c.weight, 0) / weightSum) : null;
  const totalWeight = SCORE_CATEGORIES.reduce((s, c) => s + c.weight, 0);
  return {
    score,
    categories,
    coverage: { categoriesAssessed: scored.length, categoriesTotal: categories.length, weightAssessed: Math.round((100 * weightSum) / totalWeight), checksAssessed: scored.reduce((s, c) => s + c.assessed, 0) },
  };
}
