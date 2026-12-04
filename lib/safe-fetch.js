// SSRF-safe HTTP(S) GET for fetching user-supplied website URLs (lib/site-audit.js, api/quick-check.js).
//
// Guarantees (each covered by scripts/tests/security-ssrf.test.mjs):
//   * only http/https, only ports 80/443, no embedded credentials
//   * IP literals (v4, v6, v4-mapped v6, integer/hex forms after URL parsing) checked directly
//   * hostnames resolved by OUR lookup at connect time; if ANY resolved address is private,
//     loopback, link-local (incl. cloud metadata 169.254.169.254), CGNAT, reserved, documentation
//     or multicast, the connection is refused. The address checked is the address connected to,
//     so DNS rebinding (public on check, private on connect) can't slip through.
//   * every redirect hop is a fresh request through the same checks (max 4 hops)
//   * total deadline, socket timeout, response size cap (also applied after decompression)
//   * response bodies are only ever read as text; nothing fetched is executed
import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import zlib from "node:zlib";
import { isIP } from "node:net";

export const USER_AGENT = "WebConvertPro-Audit/1.0 (+https://webconvertpro.com/visibility-report-methodology/)";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 2_000_000;

function ipv4ToInt(ip) { return ip.split(".").reduce((n, o) => (n << 8) + Number(o), 0) >>> 0; }
const V4_BLOCKS = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
].map(([base, bits]) => [ipv4ToInt(base), bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0]);

export function isPrivateIp(raw) {
  const ip = String(raw || "").replace(/^\[|\]$/g, "").toLowerCase();
  const kind = isIP(ip);
  if (kind === 4) { const n = ipv4ToInt(ip); return V4_BLOCKS.some(([base, mask]) => ((n & mask) >>> 0) === base); }
  if (kind !== 6) return true; // not an IP at all: treat as unsafe
  if (ip === "::" || ip === "::1") return true;
  // IPv4-mapped / -compatible / NAT64 forms carry a v4 address: check that address.
  const dotted = ip.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (dotted && /^(::ffff:|::|64:ff9b::)/.test(ip)) return isPrivateIp(dotted[1]);
  const hexMapped = ip.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) { const a = parseInt(hexMapped[1], 16), b = parseInt(hexMapped[2], 16); return isPrivateIp(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`); }
  const first = parseInt(ip.split(":")[0] || "0", 16);
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (ip.startsWith("2001:db8:") || ip.startsWith("2001:0db8:")) return true; // documentation
  return false;
}

// Validate and normalise a user-supplied website address. Returns a URL or null.
export function normalizeUrl(raw) {
  let s = String(raw || "").trim();
  if (!s || s.length > 2048) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
  let u;
  try { u = new URL(s); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  if (u.port && !["80", "443"].includes(u.port)) return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) { if (isPrivateIp(host)) return null; }
  else if (!host.includes(".") || /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/i.test(host)) return null;
  u.hash = "";
  return u;
}

// dns.lookup wrapper used by http(s).request at connect time. Rejects if any address is unsafe.
export function makeSafeLookup(resolver = dns.lookup) {
  return function safeLookup(hostname, options, callback) {
    if (typeof options === "function") { callback = options; options = {}; }
    resolver(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err);
      const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: isIP(addresses) }];
      if (!list.length || list.some((a) => isPrivateIp(a.address))) {
        const e = new Error("private_address"); e.code = "EPRIVATE"; return callback(e);
      }
      if (options && options.all) return callback(null, list);
      return callback(null, list[0].address, list[0].family);
    });
  };
}

function requestOnce(url, { timeoutMs, maxBytes, lookup, accept }) {
  return new Promise((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isPrivateIp(host)) return reject(Object.assign(new Error("private_address"), { code: "EPRIVATE" }));
    const lib = url.protocol === "https:" ? https : http;
    const deadline = setTimeout(() => { req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })); }, timeoutMs);
    const req = lib.request(url, {
      method: "GET", lookup, timeout: timeoutMs,
      headers: { "user-agent": USER_AGENT, accept: accept || "text/html,application/xhtml+xml", "accept-encoding": "gzip, deflate, br" },
    }, (res) => {
      const enc = String(res.headers["content-encoding"] || "").toLowerCase();
      let stream = res;
      if (enc === "gzip") stream = res.pipe(zlib.createGunzip());
      else if (enc === "deflate") stream = res.pipe(zlib.createInflate());
      else if (enc === "br") stream = res.pipe(zlib.createBrotliDecompress());
      const chunks = []; let size = 0; let truncated = false;
      stream.on("data", (c) => { size += c.length; if (size > maxBytes) { truncated = true; res.destroy(); stream.destroy && stream.destroy(); return; } chunks.push(c); });
      const done = () => { clearTimeout(deadline); resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8"), truncated }); };
      stream.on("end", done);
      stream.on("close", () => { if (truncated) done(); });
      stream.on("error", (e) => { clearTimeout(deadline); if (truncated) done(); else reject(e); });
    });
    req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })));
    req.on("error", (e) => { clearTimeout(deadline); reject(e); });
    req.end();
  });
}

// GET with manual, re-validated redirects. Resolves { finalUrl, status, headers, body, redirects, truncated }.
export async function safeGet(input, { maxHops = 4, timeoutMs = DEFAULT_TIMEOUT_MS, maxBytes = DEFAULT_MAX_BYTES, resolver, accept } = {}) {
  let current = input instanceof URL ? input : normalizeUrl(input);
  if (!current) throw Object.assign(new Error("invalid_url"), { code: "EINVALID" });
  const lookup = makeSafeLookup(resolver);
  for (let hop = 0; hop <= maxHops; hop++) {
    const res = await requestOnce(current, { timeoutMs, maxBytes, lookup, accept });
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      const next = normalizeUrl(new URL(res.headers.location, current).href);
      if (!next) throw Object.assign(new Error("unsafe_redirect"), { code: "EREDIRECT" });
      current = next;
      continue;
    }
    return { ...res, finalUrl: current, redirects: hop };
  }
  throw Object.assign(new Error("too_many_redirects"), { code: "EREDIRECT" });
}

// Minimal robots.txt check for a single path: honour "Disallow" for our user agent (or *).
export function robotsDisallows(robotsTxt, path = "/", agent = "webconvertpro-audit") {
  const groups = []; let current = null; let lastWasAgent = false;
  for (const raw of String(robotsTxt || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !current) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase()); lastWasAgent = true;
    } else if (current && (key === "allow" || key === "disallow")) { current.rules.push({ allow: key === "allow", path: value }); lastWasAgent = false; }
    else lastWasAgent = false;
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  const applicable = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  let best = null;
  for (const g of applicable) for (const r of g.rules) {
    if (!r.path) continue; // "Disallow:" (empty) allows everything
    const p = r.path.replace(/\*$/, "");
    if (path.startsWith(p) && (!best || p.length > best.len || (p.length === best.len && r.allow))) best = { len: p.length, allow: r.allow };
  }
  return Boolean(best && !best.allow);
}

export async function checkRobots(url, opts = {}) {
  try {
    const res = await safeGet(new URL("/robots.txt", url).href, { ...opts, maxBytes: 200_000, timeoutMs: 5_000, accept: "text/plain" });
    if (res.status >= 400) return { allowed: true, reason: "no_robots" };
    return { allowed: !robotsDisallows(res.body, url.pathname || "/"), reason: "robots_txt" };
  } catch (e) {
    return { allowed: true, reason: "robots_unreachable" };
  }
}
