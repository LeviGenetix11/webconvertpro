// Browser test for the consent-gated tracking loader. Builds the site with FAKE tracking IDs into a
// throwaway folder, serves it locally, and checks with Playwright that:
//   - no Google/Meta script is requested before the visitor chooses
//   - "No thanks" keeps everything off, and is remembered
//   - "Accept" loads GA4 + Meta, and is remembered (no banner on the next page)
// All third-party requests are intercepted and answered locally: nothing reaches Google/Meta.
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, rm } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = "_site-consent-test";
const results = [];
const check = (name, cond, detail) => { results.push(cond); console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`); };

const build = spawnSync(process.execPath, ["node_modules/@11ty/eleventy/cmd.cjs", `--output=${OUT}`, "--quiet"], {
  encoding: "utf8", env: { ...process.env, GA4_MEASUREMENT_ID: "G-TEST12345", META_PIXEL_ID: "123456789012" },
});
if (build.status !== 0) { console.log(build.stdout, build.stderr); process.exit(1); }

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  try { const body = await readFile(join(OUT, p)); res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }); res.end(body); }
  catch (e) { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
async function session() {
  const context = await browser.newContext();
  const thirdParty = [];
  await context.route(/googletagmanager\.com|facebook\.net|facebook\.com|tiktok\.com|fonts\.(googleapis|gstatic)\.com/, (route) => {
    const u = route.request().url();
    if (!/fonts\./.test(u)) thirdParty.push(u);
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  return { context, thirdParty };
}

try {
  {
    const { context, thirdParty } = await session();
    const page = await context.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    check("banner is shown on first visit", await page.isVisible("#consent-banner"));
    check("no tracking script is requested before a choice", thirdParty.length === 0, thirdParty.join(", "));
    await page.click('[data-consent="decline"]');
    await page.waitForTimeout(300);
    check("'No thanks' hides the banner and loads nothing", !(await page.isVisible("#consent-banner")) && thirdParty.length === 0, thirdParty.join(", "));
    await page.goto(BASE + "/services/", { waitUntil: "networkidle" });
    check("decline is remembered on the next page (no banner, still nothing loaded)", !(await page.isVisible("#consent-banner")) && thirdParty.length === 0);
    await page.click("[data-consent-open]");
    check("'Cookie settings' reopens the banner", await page.isVisible("#consent-banner"));
    await context.close();
  }
  {
    const { context, thirdParty } = await session();
    const page = await context.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.click('[data-consent="accept"]');
    await page.waitForTimeout(500);
    check("'Accept' loads GA4 (gtag.js with the configured ID)", thirdParty.some((u) => u.includes("googletagmanager.com/gtag/js?id=G-TEST12345")), thirdParty.join(", "));
    check("'Accept' loads the Meta Pixel", thirdParty.some((u) => u.includes("connect.facebook.net")));
    const consent = await page.evaluate(() => window.dataLayer.filter((e) => e[0] === "consent").map((e) => e[1] + ":" + e[2].analytics_storage));
    check("Consent Mode: default denied, then updated to granted", consent[0] === "default:denied" && consent.includes("update:granted"), JSON.stringify(consent));
    await page.goto(BASE + "/services/", { waitUntil: "networkidle" });
    check("accept is remembered (no banner on the next page)", !(await page.isVisible("#consent-banner")));
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
  await rm(OUT, { recursive: true, force: true });
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} consent checks passed.`);
if (passed !== results.length) process.exit(1);
