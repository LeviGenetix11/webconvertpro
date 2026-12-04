// Browser test for the instant check UI on /free-visibility-report/. Serves the built _site
// (run `npm run build` first) and mocks /api/quick-check, so no network or real website is used.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const results = [];
const check = (name, cond, detail) => { results.push(!!cond); console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`); };
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join("_site", p)); res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;
const OK = { ok: true, url: "https://acme.ca/", checkedAt: "2026-12-04T00:00:00Z",
  score: { score: 59, coverage: { categoriesAssessed: 3, categoriesTotal: 4, weightAssessed: 80, checksAssessed: 5 }, categories: [
    { id: "search", name: "Search visibility", weight: 40, assessed: 2, passed: 1, score: 50 }, { id: "mobile", name: "Mobile and contact", weight: 25, assessed: 2, passed: 1, score: 50 },
    { id: "speed", name: "Speed (Google PageSpeed)", weight: 20, assessed: 0, passed: 0, score: null }, { id: "trust", name: "Trust and security", weight: 15, assessed: 1, passed: 1, score: 100 }] },
  findings: [{ key: "https", label: "Secure connection (HTTPS)", status: "good", detail: "Loads over HTTPS." }, { key: "tel_link", label: "Tap-to-call phone number", status: "improve", detail: "No <b>tap-to-call</b> link found." }] };

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await page.route(/googleapis|gstatic/, (r) => r.abort());
  let mode = "ok", requests = 0, inFlight = null;
  await page.route("**/api/quick-check", async (route) => {
    requests++;
    if (mode === "error") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, error: "unreachable", message: "We couldn't reach that website just now." }) });
    // Capture the UI state WHILE the request is in flight.
    inFlight = await page.evaluate(() => ({ status: document.querySelector(".qc-status").className, disabled: document.querySelector('[data-track-cta="qc_run"]').disabled }));
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(OK) });
  });
  await page.goto(BASE + "/free-visibility-report/", { waitUntil: "load" });

  await page.click('[data-track-cta="qc_run"]');
  check("empty submit shows an accessible inline error, no request", (await page.textContent(".qc-status")).includes("Enter your website") && requests === 0);

  await page.fill("#qc-url", "acme.ca");
  await page.click('[data-track-cta="qc_run"]');
  await page.waitForSelector("[data-qc-results]:not([hidden])");
  check("shows a loading state and disables the button while checking", inFlight && /qc-status--loading/.test(inFlight.status) && inFlight.disabled, JSON.stringify(inFlight));
  check("renders the score and its coverage", (await page.textContent("[data-qc-score]")).trim() === "59" && (await page.textContent("[data-qc-coverage]")).includes("5 automated checks"));
  check("unmeasured category says so instead of showing zero", (await page.textContent("[data-qc-cats]")).includes("Checked in your full report"));
  check("findings carry text labels, not just colour", (await page.textContent("[data-qc-findings]")).includes("Worth fixing") && (await page.textContent("[data-qc-findings]")).includes("Working"));
  check("finding text is escaped (no HTML injection from results)", (await page.innerHTML("[data-qc-findings]")).includes("&lt;b&gt;tap-to-call&lt;/b&gt;"));
  check("the full-report form is prefilled: has website = yes, address, preliminary score", await page.isChecked('form[data-lead-form="visibility_assessment"] input[name="has_website"][value="yes"]') && (await page.inputValue('form[data-lead-form="visibility_assessment"] input[name="website"]')) === "https://acme.ca/" && (await page.inputValue('form[data-lead-form="visibility_assessment"] input[name="preliminary_score"]')).startsWith("59/100"));
  check("methodology link and consultation/full-report CTAs are shown", await page.isVisible('[data-qc-results] a[href="/visibility-report-methodology/"]') && await page.isVisible("[data-qc-full]"));

  await page.reload({ waitUntil: "load" });
  check("results survive a reload (sessionStorage), so nothing is lost if a later step fails", await page.isVisible("[data-qc-results]") && (await page.textContent("[data-qc-score]")).trim() === "59");

  mode = "error";
  await page.evaluate(() => sessionStorage.clear());
  await page.fill("#qc-url", "down.example");
  await page.click('[data-track-cta="qc_run"]');
  await page.waitForSelector(".qc-status--error");
  check("a failed check shows the server's message and a retry button", (await page.textContent(".qc-status")).includes("couldn't reach") && await page.isVisible("[data-qc-retry]"));
  mode = "ok";
  const before = requests;
  await page.click("[data-qc-retry]");
  await page.waitForFunction(() => document.querySelector("[data-qc-score]").textContent.trim() === "59");
  check("retry re-runs the check and recovers", requests === before + 1);

  await page.click("[data-qc-nosite]");
  check("'Don't have a website?' selects 'Not yet' on the full form", await page.isChecked('form[data-lead-form="visibility_assessment"] input[name="has_website"][value="no"]'));
  await page.close();
} finally { await browser.close(); server.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} instant-check UI checks passed.`);
if (passed !== results.length) process.exit(1);
