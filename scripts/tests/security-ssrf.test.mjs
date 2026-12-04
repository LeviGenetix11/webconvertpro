// Security tests for the website crawler (lib/safe-fetch.js), the scoring engine and the instant
// check endpoint (api/quick-check.js). A real HTTP server runs on 127.0.0.1 during these tests;
// every check below proves the crawler can NOT reach it, however the address is disguised.
import { createServer } from "node:http";
const results = [];
const check = (name, cond, detail) => { results.push(!!cond); console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`); };

const sf = await import("../../lib/safe-fetch.js");
const sa = await import("../../lib/site-audit.js");

// ---------- address classification ----------
const unsafe = ["127.0.0.1", "127.8.9.10", "10.0.0.5", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1", "::1", "::", "fd00::1", "fc00::1", "fe80::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "64:ff9b::127.0.0.1", "2001:db8::1", "not-an-ip"];
const safe = ["8.8.8.8", "1.1.1.1", "76.76.21.21", "2606:4700:4700::1111", "172.32.0.1", "192.169.0.1"];
check("private/loopback/link-local/metadata/CGNAT/multicast/mapped addresses are unsafe", unsafe.every((ip) => sf.isPrivateIp(ip)), unsafe.filter((ip) => !sf.isPrivateIp(ip)).join(","));
check("ordinary public addresses are allowed", safe.every((ip) => !sf.isPrivateIp(ip)), safe.filter((ip) => sf.isPrivateIp(ip)).join(","));

// ---------- URL validation ----------
const badUrls = ["http://127.0.0.1/", "http://2130706433/", "http://0x7f000001/", "http://0177.0.0.1/", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://169.254.169.254/latest/meta-data/", "http://localhost/", "http://foo.localhost/", "http://printer.local/", "http://intranet/", "file:///etc/passwd", "ftp://example.com/", "gopher://example.com/", "javascript:alert(1)", "http://user:pass@example.com/", "http://example.com:8080/", "http://example.com:22/", "", "x".repeat(3000)];
check("unsafe or malformed URLs are rejected before any fetch", badUrls.every((u) => sf.normalizeUrl(u) === null), badUrls.filter((u) => sf.normalizeUrl(u) !== null).join(" , "));
check("normal business URLs are accepted (scheme added, fragment dropped)", sf.normalizeUrl("acme.ca").href === "https://acme.ca/" && sf.normalizeUrl("http://www.acme.ca/about#x").href === "http://www.acme.ca/about");

// ---------- live loopback server: must never be reached ----------
let served = 0;
const server = createServer((req, res) => { served++; res.writeHead(200, { "content-type": "text/html" }); res.end("<title>internal</title>"); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const attempts = [
  ["localhost by name", () => sf.safeGet(`http://localhost:${port}/`)],
  ["loopback IP", () => sf.safeGet(new URL(`http://127.0.0.1:${port}/`))],
  // DNS rebinding / attacker-controlled DNS: a public-looking name that resolves to loopback.
  ["public-looking hostname resolving to 127.0.0.1", () => sf.safeGet(new URL(`http://totally-public.example.com:${port}/`), { resolver: (h, o, cb) => cb(null, [{ address: "127.0.0.1", family: 4 }]) })],
  ["hostname resolving to a mix of public and private addresses", () => sf.safeGet(new URL(`http://mixed.example.com:${port}/`), { resolver: (h, o, cb) => cb(null, [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }]) })],
  ["hostname resolving to the cloud metadata address", () => sf.safeGet(new URL(`http://meta.example.com:${port}/`), { resolver: (h, o, cb) => cb(null, [{ address: "169.254.169.254", family: 4 }]) })],
];
for (const [label, fn] of attempts) {
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  check(`blocked: ${label}`, err && (err.code === "EPRIVATE" || err.code === "EINVALID"), err ? err.code + " " + err.message : "request succeeded");
}
check("the internal server received zero requests", served === 0, `served=${served}`);
server.close();

// ---------- redirects, robots ----------
check("redirect targets go through the same validation (private redirect target rejected)", sf.normalizeUrl(new URL("http://169.254.169.254/", "https://acme.ca/").href) === null && sf.normalizeUrl(new URL("//localhost/x", "https://acme.ca/").href) === null);
check("robots.txt 'Disallow: /' for everyone is respected", sf.robotsDisallows("User-agent: *\nDisallow: /", "/"));
check("robots.txt targeting our agent is respected", sf.robotsDisallows("User-agent: WebConvertPro-Audit\nDisallow: /\n\nUser-agent: *\nAllow: /", "/"));
check("robots.txt that allows us, or blocks only other paths, does not stop the audit", !sf.robotsDisallows("User-agent: *\nDisallow: /admin/", "/") && !sf.robotsDisallows("User-agent: *\nDisallow:", "/") && !sf.robotsDisallows("", "/") && !sf.robotsDisallows("User-agent: *\nDisallow: /\nAllow: /", "/"));

// ---------- scoring ----------
const F = (key, status) => ({ key, status });
const s1 = sa.scoreFindings([F("https", "good"), F("viewport", "good"), F("tel_link", "improve"), F("title", "good"), F("meta_description", "improve"), F("speed", "info")]);
check("score = weighted pass rate over ASSESSED categories only (speed not measured is excluded)", s1.score === 59 && s1.categories.find((c) => c.id === "speed").score === null && s1.coverage.weightAssessed === 80, JSON.stringify(s1));
const allGood = sa.scoreFindings(["title", "meta_description", "h1", "local_schema", "img_alt", "og_image", "viewport", "tel_link", "https"].map((k) => F(k, "good")));
check("all assessed checks passing = 100, whatever is missing", allGood.score === 100);
check("nothing assessed = no score (null), not zero", sa.scoreFindings([F("html_size", "info"), F("speed", "info")]).score === null && sa.scoreFindings([]).score === null);
const withSpeed = sa.scoreFindings([F("https", "good"), F("speed", "improve")]);
check("measured speed counts with its weight", withSpeed.score === Math.round((100 * 15 + 0 * 20) / 35));
check("info findings never change the score", sa.scoreFindings([F("https", "good")]).score === sa.scoreFindings([F("https", "good"), F("html_size", "info")]).score);
const wSum = sa.SCORE_CATEGORIES.reduce((s, c) => s + c.weight, 0);
check("category weights sum to 100 and every scored key is in exactly one category", wSum === 100 && new Set(sa.SCORE_CATEGORIES.flatMap((c) => c.keys)).size === sa.SCORE_CATEGORIES.flatMap((c) => c.keys).length);

// ---------- quick-check endpoint ----------
const qc = await import("../../api/quick-check.js");
const call = async (body, { ip = "203.0.113.50", origin = "https://webconvertpro.com", method = "POST" } = {}) => {
  const st = {};
  await qc.default({ method, headers: { origin, "x-forwarded-for": ip }, body, socket: {} }, { setHeader() {}, status(c) { st.c = c; return { json: (o) => (st.j = o) }; } });
  return st;
};
qc._resetForTests();
let r = await call({ url: "http://127.0.0.1/" });
check("quick-check refuses private addresses with a clear message", r.c === 400 && r.j.error === "blocked_address" && r.j.message);
r = await call({ url: "nonsense" });
check("quick-check rejects invalid input", r.c === 400 && r.j.error === "invalid_url");
r = await call({ url: "acme.ca" }, { origin: "https://evil.example" });
check("quick-check rejects foreign origins", r.c === 403);
r = await call({}, { method: "GET" });
check("quick-check rejects GET", r.c === 405);
process.env.QUICK_CHECK_MODE = "off";
r = await call({ url: "acme.ca" });
check("QUICK_CHECK_MODE=off disables the endpoint without touching the rest of the site", r.c === 503 && r.j.error === "disabled");
delete process.env.QUICK_CHECK_MODE;
// Rate limit: invalid hosts resolve fast and still count; use a real-looking but unresolvable domain.
qc._resetForTests();
const statuses = [];
for (let i = 0; i < 7; i++) statuses.push((await call({ url: `https://no-such-host-${i}.invalid/` }, { ip: "198.51.100.77" })).c);
check("per-IP rate limit kicks in after 5 checks", statuses.slice(0, 5).every((c) => c === 200) && statuses[5] === 429 && statuses[6] === 429, statuses.join(","));
r = await call({ url: "https://no-such-host-x.invalid/" }, { ip: "198.51.100.78" });
check("an unreachable site returns a friendly, non-fatal message", r.c === 200 && r.j.ok === false && r.j.error === "unreachable" && /review it by hand/.test(r.j.message));

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} security/scoring checks passed.`);
if (passed !== results.length) process.exit(1);
