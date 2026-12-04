// Content-Security-Policy regression test. Builds the site with FAKE tracking IDs into a temp
// folder, serves it with the exact headers from vercel.json, visits key pages (map, video,
// calculators, report tool, blog) and accepts tracking consent, then fails on any CSP violation.
// Third-party requests are intercepted and answered locally (nothing reaches Google/Meta/OSM).
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = "_site-csp-test";
const results = [];
const check = (name, cond, detail) => { results.push(cond); console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`); };

const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
const globalHeaders = Object.fromEntries(vercel.headers.find((h) => h.source === "/(.*)").headers.map((h) => [h.key, h.value]));
check("vercel.json sets a Content-Security-Policy", Boolean(globalHeaders["Content-Security-Policy"]));
check("CSP forbids framing, plugins and foreign form targets", /frame-ancestors 'none'/.test(globalHeaders["Content-Security-Policy"]) && /object-src 'none'/.test(globalHeaders["Content-Security-Policy"]) && /form-action 'self'/.test(globalHeaders["Content-Security-Policy"]));

const build = spawnSync(process.execPath, ["node_modules/@11ty/eleventy/cmd.cjs", `--output=${OUT}`, "--quiet"], { encoding: "utf8", env: { ...process.env, GA4_MEASUREMENT_ID: "G-TEST12345", META_PIXEL_ID: "123456789012" } });
if (build.status !== 0) { console.log(build.stdout, build.stderr); process.exit(1); }

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".vtt": "text/vtt", ".json": "application/json", ".pdf": "application/pdf" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(OUT, p)); res.writeHead(200, { ...globalHeaders, "Strict-Transport-Security": "max-age=0", "content-type": types[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404, globalHeaders); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;
// upgrade-insecure-requests would rewrite http://localhost subresources to https; strip it for the local server only.
globalHeaders["Content-Security-Policy"] = globalHeaders["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");

const pages = ["/", "/locations/", "/locations/pickering/", "/locations/greater-toronto-area/", "/about/", "/free-visibility-report/", "/visibility-report-methodology/", "/tools/website-opportunity-calculator/", "/tools/missed-call-calculator/", "/local-seo/", "/services/", "/blog/", "/blog/local-seo-for-small-business/", "/roofing/", "/contact/", "/branding/"];
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  await context.route(/^https:\/\/(?!localhost)/, (route) => {
    const u = route.request().url();
    const type = /\.css(\?|$)/.test(u) ? "text/css" : /\.png|tile/.test(u) ? "image/png" : "text/javascript";
    route.fulfill({ status: 200, contentType: type, body: type === "image/png" ? Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64") : "" });
  });
  {
    // Control: prove the harness detects violations, so "0 violations" above actually means something.
    const page = await context.newPage();
    const violations = [];
    await page.exposeFunction("__cspViolation", (v) => violations.push(v));
    await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => window.__cspViolation(`${e.violatedDirective} ${e.blockedURI}`)));
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.evaluate(() => { const s = document.createElement("script"); s.src = "https://evil.example.com/x.js"; document.head.appendChild(s); });
    await page.waitForTimeout(500);
    check("control: a script from an unapproved domain is blocked and detected", violations.some((v) => v.includes("evil.example.com")), violations.join(" | "));
    await page.close();
  }
  for (const path of pages) {
    const page = await context.newPage();
    const violations = [];
    await page.exposeFunction("__cspViolation", (v) => violations.push(v));
    await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => window.__cspViolation(`${e.violatedDirective} ${e.blockedURI}`)));
    const res = await page.goto(BASE + path, { waitUntil: "load" });
    if (path === "/") { const btn = page.locator('[data-consent="accept"]'); if (await btn.isVisible()) await btn.click(); }
    await page.waitForTimeout(600);
    check(`no CSP violations on ${path}${path === "/" ? " (after accepting tracking)" : ""}`, res.status() === 200 && violations.length === 0, `status ${res.status()} ${violations.join(" | ")}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
  await rm(OUT, { recursive: true, force: true });
}
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} CSP checks passed.`);
if (passed !== results.length) process.exit(1);
