// Instant preliminary website check for the Visibility Report page. No contact details needed.
//
// POST { url } -> { ok, url, score, findings } using the same fact-only engine as the full audit
// (lib/site-audit.js) but WITHOUT Google PageSpeed (no API quota spent, fast). Nothing is stored.
//
// Controls (all server-side):
//   QUICK_CHECK_MODE=off            emergency switch: endpoint returns 503, page falls back to the form
//   rate limits                     5 checks / 10 min per IP, 120 / hour per instance
//   cache                           30 min per normalised URL (per instance)
//   SSRF protection                 lib/safe-fetch.js (private networks, metadata, redirects, rebinding)
//   origin check                    same allow-list as /api/submit-lead
// Logs host + outcome only: no IP, no full URL path.
import { runSiteAudit } from "../lib/site-audit.js";
import { normalizeUrl } from "../lib/safe-fetch.js";

const ALLOWED_ORIGINS = ["https://webconvertpro.com", "https://www.webconvertpro.com"];
const PER_IP = { max: 5, windowMs: 10 * 60_000 };
const GLOBAL = { max: 120, windowMs: 60 * 60_000 };
const CACHE_MS = 30 * 60_000;
const hits = new Map(); // ip -> timestamps
let globalHits = [];
const cache = new Map(); // url -> { at, body }

function originOk(origin) {
  if (!origin) return true;
  return ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) || /^http:\/\/localhost:\d+$/.test(origin);
}
function limited(ip) {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < GLOBAL.windowMs);
  const mine = (hits.get(ip) || []).filter((t) => now - t < PER_IP.windowMs);
  if (mine.length >= PER_IP.max || globalHits.length >= GLOBAL.max) return true;
  mine.push(now); hits.set(ip, mine); globalHits.push(now);
  return false;
}
export function _resetForTests() { hits.clear(); globalHits = []; cache.clear(); }

const MESSAGES = {
  invalid_url: "That doesn't look like a website address. Try something like yourbusiness.ca.",
  blocked_address: "That address can't be checked automatically.",
  robots_disallowed: "This website asks automated tools not to visit it, so we didn't. We can still review it by hand in your full report.",
  unsafe_redirect: "This website redirects somewhere we can't safely follow. We can still review it by hand in your full report.",
  unreachable: "We couldn't reach that website just now. Check the address, or request the full report and we'll review it by hand.",
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ ok: false, error: "method_not_allowed" }); return; }
  if (!originOk(req.headers.origin)) { res.status(403).json({ ok: false, error: "origin_not_allowed" }); return; }
  if ((process.env.QUICK_CHECK_MODE || "").toLowerCase() === "off") { res.status(503).json({ ok: false, error: "disabled", message: "The instant check is paused right now. You can still request your full report below." }); return; }

  const body = typeof req.body === "object" && req.body ? req.body : {};
  if (body._hp) { res.status(200).json({ ok: false, error: "invalid_url", message: MESSAGES.invalid_url }); return; }
  const url = normalizeUrl(typeof body.url === "string" ? body.url : "");
  if (!url) {
    const result = await runSiteAudit(String(body.url || "")); // classifies invalid vs. private without fetching
    res.status(400).json({ ok: false, error: result.error, message: MESSAGES[result.error] || MESSAGES.invalid_url });
    return;
  }
  const key = url.href;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) { res.status(200).json({ ...hit.body, cached: true }); return; }

  const fwd = req.headers["x-forwarded-for"];
  const ip = (typeof fwd === "string" && fwd.split(",")[0].trim()) || (req.socket && req.socket.remoteAddress) || "unknown";
  if (limited(ip)) { res.status(429).json({ ok: false, error: "rate_limited", message: "You've run a few checks already. Please wait a few minutes, or request your full report below." }); return; }

  let result;
  try { result = await runSiteAudit(key, { psi: false }); }
  catch (err) { result = { ok: false, error: "unreachable" }; }
  console.log(JSON.stringify({ at: new Date().toISOString(), job: "quick-check", host: url.hostname, ok: result.ok, error: result.error, score: result.score && result.score.score }));
  if (!result.ok) { res.status(200).json({ ok: false, error: result.error, message: MESSAGES[result.error] || MESSAGES.unreachable }); return; }
  const out = { ok: true, url: result.url, score: result.score, findings: result.findings, checkedAt: result.auditedAt };
  cache.set(key, { at: Date.now(), body: out });
  res.status(200).json(out);
}
