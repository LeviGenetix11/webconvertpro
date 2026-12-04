// Internal review page for automated audit drafts (lib/site-audit.js). Owner-only, via a signed,
// expiring link in the owner's task email: ?n=<Brevo note id>&e=<prospect email>&x=<expiry>&t=<HMAC>.
//
// GET  shows the draft exactly as the prospect would get it, with a checkbox per finding (untick
//      anything wrong) and an optional personal note. GET never sends anything, so link scanners
//      that pre-open URLs in email can't trigger a send.
// POST (the "Send" button, same signed params) emails the approved findings to the prospect and
//      stamps the Brevo note "[SENT ...]" so it can't be sent twice.
import { verifyReviewToken, parseNote, findingsHtml, scoreFindings } from "../lib/site-audit.js";
import { esc } from "../lib/lead-emails.js";
import { wrapTransactionalHtml, FROM } from "../lib/email-brand.js";

const SITE = "https://webconvertpro.com";
// Booking link for "Discuss My Visibility Report". BOOKING_URL env overrides; default is the Google
// Appointment Schedule already used site-wide (site.json calendarUrl).
const BOOKING_URL = process.env.BOOKING_URL || "https://calendar.app.google/qYg6icqLKNFo5WUJ9";

const H = (apiKey) => ({ "api-key": apiKey, accept: "application/json", "content-type": "application/json" });

function page(res, status, title, body) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.status(status).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#101D35;background:#F7F9FC;margin:0;padding:24px}main{max-width:720px;margin:0 auto;background:#fff;border-radius:12px;padding:28px}h1{font-size:22px}textarea{width:100%;min-height:90px;font:inherit;padding:8px;box-sizing:border-box}button{background:#1769D2;color:#fff;border:0;border-radius:8px;padding:12px 22px;font-weight:700;font-size:15px;cursor:pointer}.muted{color:#64748B;font-size:13px}</style></head><body><main>${body}</main></body></html>`);
}

export function reportEmailHtml(data, findings, personalNote) {
  const name = /^[\p{L}][\p{L}\p{M} .'’-]{0,29}$/u.test(data.firstName || "") ? data.firstName : "there";
  const good = findings.filter((f) => f.status === "good"), fix = findings.filter((f) => f.status === "improve"), info = findings.filter((f) => f.status === "info");
  const section = (title, list) => (list.length ? `<h3 style="font-size:16px;margin:22px 0 6px">${title}</h3>${findingsHtml(list)}` : "");
  // Score is recomputed from ONLY the findings the owner approved, so an unticked (wrong) finding
  // can't still drag the number down. Missing checks are excluded, per the methodology page.
  const s = scoreFindings(findings);
  const scoreBlock = s.score == null ? "" : `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#F1F5FB;border-radius:10px;width:100%"><tr><td style="padding:16px 18px">
<p style="margin:0;font-size:13px;color:#64748B">Website basics score</p>
<p style="margin:2px 0 6px;font-size:30px;font-weight:800;color:#101D35">${s.score}<span style="font-size:16px;color:#64748B">/100</span></p>
<p style="margin:0;font-size:13px;color:#64748B">Based on ${s.coverage.checksAssessed} checks across ${s.coverage.categoriesAssessed} of ${s.coverage.categoriesTotal} categories. Anything we couldn't check is left out, not counted against you. This is our score, not a Google metric. <a href="${SITE}/visibility-report-methodology/">How it works</a>.</p>
</td></tr></table>`;
  const btn = (href, label, primary) => `<a href="${href}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px;${primary ? "background:#1769D2;color:#fff" : "border:1.5px solid #1769D2;color:#1769D2"}">${label}</a>`;
  const websiteIssues = fix.some((f) => ["viewport", "https", "speed", "tel_link"].includes(f.key));
  const body = `<p>Hi ${esc(name)},</p>
<p>Here's the Visibility Report review of <strong>${esc(data.url)}</strong> you asked for. We checked the things that matter most when a homeowner finds you on their phone. Every point below comes from your actual homepage${findings.some((f) => /PageSpeed/.test(f.label)) ? " or Google's own PageSpeed test" : ""}, and a person has checked it.</p>
${personalNote ? `<p style="border-left:3px solid #1769D2;padding-left:12px;white-space:pre-wrap">${esc(personalNote)}<br><span style="color:#64748B">— Levi</span></p>` : ""}
${scoreBlock}
${section("Worth fixing", fix)}${section("What's already working", good)}${section("For reference", info)}
<h3 style="font-size:16px;margin:26px 0 8px">Want help with any of this?</h3>
<p>Reply to this email, or pick a time to talk it through. No obligation.</p>
<p>${btn(BOOKING_URL, "Discuss My Visibility Report", true)}${btn(SITE + "/services/", "Explore Recommended Services", false)}${websiteIssues ? btn(SITE + "/preview/", "Request My Free Website Preview", false) : ""}</p>`;
  return wrapTransactionalHtml(body, { preheader: `Your Visibility Report review for ${data.url}` });
}

export default async function handler(req, res) {
  const q = req.query || Object.fromEntries(new URL(req.url, "https://x").searchParams);
  const { n, e, x, t } = q;
  if (!n || !e || !verifyReviewToken(n, e, x, t)) return page(res, 401, "Link not valid", "<h1>This review link isn't valid or has expired.</h1><p class=\"muted\">Links last 14 days. The draft is still saved as a note on the contact in Brevo.</p>");
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return page(res, 500, "Not configured", "<h1>Not configured</h1>");

  const noteRes = await fetch(`https://api.brevo.com/v3/crm/notes/${encodeURIComponent(n)}`, { headers: H(apiKey) });
  if (!noteRes.ok) return page(res, 404, "Draft not found", "<h1>That draft couldn't be found.</h1><p class=\"muted\">It may have been deleted in Brevo.</p>");
  const note = await noteRes.json();
  const data = parseNote(note.text);
  if (!data || String(data.email).toLowerCase() !== String(e).toLowerCase()) return page(res, 400, "Draft unreadable", "<h1>That draft couldn't be read.</h1>");
  const alreadySent = /^\[SENT /.test(note.text || "");

  if (req.method === "GET") {
    if (alreadySent) return page(res, 200, "Already sent", `<h1>Already sent</h1><p>${esc((note.text.match(/^\[SENT ([^\]]+)\]/) || [])[1] || "")}</p><p class="muted">This audit has already gone to ${esc(data.email)}.</p>`);
    return page(res, 200, "Review audit", `<h1>Review the audit for ${esc(data.business || data.email)}</h1>
<p class="muted">Site: ${esc(data.url)} · audited ${esc(data.auditedAt)} · goes to ${esc(data.email)}. Untick anything that's wrong. Nothing is sent until you press the button.</p>
<form method="POST" action="/api/review?${esc(new URLSearchParams({ n, e, x, t }).toString())}">
${findingsHtml(data.findings, { checkboxes: true })}
<p><label for="note"><strong>Personal note</strong> (optional, shown at the top of the email)</label><textarea id="note" name="note" maxlength="1500" placeholder="e.g. I had a look myself too. The biggest win here is..."></textarea></p>
<p><button type="submit">Send the audit to ${esc(data.email)}</button></p></form>`);
  }

  if (req.method !== "POST") return page(res, 405, "Not allowed", "<h1>Method not allowed</h1>");
  if (alreadySent) return page(res, 409, "Already sent", "<h1>Already sent</h1><p>Nothing was sent again.</p>");
  const body = typeof req.body === "object" && req.body ? req.body : Object.fromEntries(new URLSearchParams(String(req.body || "")));
  const include = new Set([].concat(body.include || []));
  const findings = data.findings.filter((f) => include.has(f.key));
  if (!findings.length) return page(res, 400, "Nothing selected", "<h1>Nothing was selected</h1><p>Go back and tick at least one finding.</p>");
  const personalNote = String(body.note || "").slice(0, 1500).trim();

  // Stamp first (so a double click can't send twice), then send; un-stamp if the send fails.
  const stamp = `[SENT ${new Date().toISOString()} to ${data.email}]\n`;
  const put = (text) => fetch(`https://api.brevo.com/v3/crm/notes/${encodeURIComponent(n)}`, { method: "PATCH", headers: H(apiKey), body: JSON.stringify({ text }) });
  const stampRes = await put(stamp + note.text);
  if (!stampRes.ok) return page(res, 502, "Couldn't save", "<h1>Couldn't update the draft in Brevo, so nothing was sent.</h1><p>Try again in a minute.</p>");
  const sendRes = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: H(apiKey),
    body: JSON.stringify({ sender: FROM, to: [{ email: data.email }], subject: `Your Visibility Report review: ${String(data.url).replace(/^https?:\/\//, "").replace(/\/$/, "")}`.slice(0, 150), htmlContent: reportEmailHtml(data, findings, personalNote), tags: ["audit-report"] }),
  });
  if (!sendRes.ok) { await put(note.text); return page(res, 502, "Send failed", `<h1>Brevo didn't accept the email (HTTP ${sendRes.status}).</h1><p>Nothing was sent. The draft is unchanged, so you can try again.</p>`); }
  console.log(JSON.stringify({ at: new Date().toISOString(), job: "review", action: "audit_sent", findings: findings.length }));
  return page(res, 200, "Sent", `<h1>Sent</h1><p>The audit (${findings.length} findings) went to ${esc(data.email)}. The draft in Brevo is now marked as sent.</p>`);
}
