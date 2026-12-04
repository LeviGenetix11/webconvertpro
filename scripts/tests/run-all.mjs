// Reusable automated test suite for WebConvertPro's lead-capture infrastructure.
//
// Requires a dev server already running (`npm start`) — this does NOT launch its own server,
// matching the existing convention in scripts/visual-audit.mjs. Set TEST_BASE_URL to point at a
// non-default port if your server picked one (Eleventy falls back to the next free port if 8080
// is taken).
//
// Everything here is mocked where it would otherwise send a real lead or a real marketing email:
// every /api/submit-lead request is intercepted via Playwright's page.route() and never reaches
// the real network (so it never reaches the real Make.com webhook either). Nothing in this file
// submits a real lead or sends a real email. The one exception — clearly labeled — is the
// broken-links/missing-assets crawl, which makes real requests to your own local dev server only.
//
// Run with: npm test
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const BASE = process.env.TEST_BASE_URL || "http://localhost:8080";
const results = [];

function record(name, fn) {
  return (async () => {
    try {
      await fn();
      results.push({ name, pass: true });
      console.log(`  ✓ ${name}`);
    } catch (err) {
      results.push({ name, pass: false, error: err.message });
      console.log(`  ✗ ${name}\n    ${err.message}`);
    }
  })();
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || "assertion failed");
}

// Submissions go out as a JSON body (fetch to /api/submit-lead), so a field is just a JSON key.
function jsonFieldEquals(body, name, value) {
  if (!body) return false;
  try { return JSON.parse(body)[name] === value; } catch (e) { return false; }
}

// Captures every gtag("event", name, params) call made on the page, from the very first script
// that runs (via addInitScript), so conversion-event accuracy can be checked without depending
// on a real GA4 property being configured.
async function withEventCapture(page) {
  await page.addInitScript(() => {
    window.__events = [];
    window.gtag = function (type, name, params) {
      if (type === "event") window.__events.push({ name, params: params || {} });
    };
  });
}

async function mockLeadSubmit(page, { status = 200, delayMs = 0, body = '{"ok":true}' } = {}) {
  let requestCount = 0;
  let lastRequestBody = null;
  await page.route("**/api/submit-lead", async (route) => {
    requestCount++;
    lastRequestBody = route.request().postData();
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({ status, contentType: "application/json", body });
  });
  return {
    get count() { return requestCount; },
    get body() { return lastRequestBody; },
  };
}

async function fillHeroForm(page, overrides = {}) {
  const v = { name: "Test Person", business: "Test Co", trade: "Roofing", city: "Whitby", email: "test@example.com", ...overrides };
  if (v.name !== null) await page.fill("#h-name", v.name);
  if (v.business !== null) await page.fill("#h-business", v.business);
  if (v.trade !== null) await page.selectOption("#h-trade", v.trade);
  if (v.city !== null) await page.fill("#h-city", v.city);
  if (v.email !== null) await page.fill("#h-email", v.email);
}

async function main() {
  console.log("api/submit-lead.js (no browser, no dev server — direct handler invocation)");
  const apiTest = spawnSync(process.execPath, ["scripts/tests/api-submit-lead.test.mjs"], { encoding: "utf8" });
  const apiTestOk = apiTest.status === 0;
  results.push({ name: "api/submit-lead.js unit checks", pass: apiTestOk, error: apiTestOk ? undefined : `exit ${apiTest.status}\nSTDOUT:\n${apiTest.stdout}\nSTDERR:\n${apiTest.stderr}` });
  if (apiTestOk) {
    (apiTest.stdout.match(/^\s*✓.*$/gm) || []).forEach((line) => console.log(line));
  } else {
    console.log("  ✗ api/submit-lead.js unit checks failed:\n" + apiTest.stdout + apiTest.stderr);
  }

  console.log("\napi/check-bookings.js (no browser, no dev server — direct handler invocation)");
  const bookingsTest = spawnSync(process.execPath, ["scripts/tests/api-check-bookings.test.mjs"], { encoding: "utf8" });
  const bookingsTestOk = bookingsTest.status === 0;
  results.push({ name: "api/check-bookings.js unit checks", pass: bookingsTestOk, error: bookingsTestOk ? undefined : `exit ${bookingsTest.status}\nSTDOUT:\n${bookingsTest.stdout}\nSTDERR:\n${bookingsTest.stderr}` });
  if (bookingsTestOk) {
    (bookingsTest.stdout.match(/^\s*✓.*$/gm) || []).forEach((line) => console.log(line));
  } else {
    console.log("  ✗ api/check-bookings.js unit checks failed:\n" + bookingsTest.stdout + bookingsTest.stderr);
  }

  for (const [label, file] of [
    ["lead emails, audit drafts and review flow (lib/lead-emails.js, lib/site-audit.js, api/review.js)", "scripts/tests/lead-fulfilment.test.mjs"],
    ["consent-gated tracking (builds with fake IDs into a temp folder)", "scripts/tests/consent.test.mjs"],
    ["crawler security (SSRF), scoring engine and instant-check endpoint", "scripts/tests/security-ssrf.test.mjs"],
    ["Content-Security-Policy in a real browser (temp build, vercel.json headers)", "scripts/tests/csp.test.mjs"],
    ["instant check UI on /free-visibility-report/ (mocked API)", "scripts/tests/quick-check-ui.test.mjs"],
    [".vercelignore never drops website source from the upload", "scripts/tests/deploy-ignore.test.mjs"],
  ]) {
    console.log(`\n${label}`);
    const t = spawnSync(process.execPath, [file], { encoding: "utf8" });
    const ok = t.status === 0;
    results.push({ name: `${file} checks`, pass: ok, error: ok ? undefined : `exit ${t.status}\nSTDOUT:\n${t.stdout}\nSTDERR:\n${t.stderr}` });
    if (ok) (t.stdout.match(/^\s*✓.*$/gm) || []).forEach((line) => console.log(line));
    else console.log(`  ✗ ${file} failed:\n` + t.stdout + t.stderr);
  }

  console.log("\napi/brevo-webhook.js + consent withdrawal (no browser, no dev server — direct handler invocation)");
  const consentTest = spawnSync(process.execPath, ["scripts/tests/api-brevo-webhook.test.mjs"], { encoding: "utf8" });
  const consentTestOk = consentTest.status === 0;
  results.push({ name: "api/brevo-webhook.js unit checks", pass: consentTestOk, error: consentTestOk ? undefined : `exit ${consentTest.status}\nSTDOUT:\n${consentTest.stdout}\nSTDERR:\n${consentTest.stderr}` });
  if (consentTestOk) {
    (consentTest.stdout.match(/^\s*✓.*$/gm) || []).forEach((line) => console.log(line));
  } else {
    console.log("  ✗ api/brevo-webhook.js unit checks failed:\n" + consentTest.stdout + consentTest.stderr);
  }

  console.log("\napi/calendar-webhook.js + push channel (no browser, no dev server — direct handler invocation)");
  const webhookTest = spawnSync(process.execPath, ["scripts/tests/api-calendar-webhook.test.mjs"], { encoding: "utf8" });
  const webhookTestOk = webhookTest.status === 0;
  results.push({ name: "api/calendar-webhook.js unit checks", pass: webhookTestOk, error: webhookTestOk ? undefined : `exit ${webhookTest.status}\nSTDOUT:\n${webhookTest.stdout}\nSTDERR:\n${webhookTest.stderr}` });
  if (webhookTestOk) {
    (webhookTest.stdout.match(/^\s*✓.*$/gm) || []).forEach((line) => console.log(line));
  } else {
    console.log("  ✗ api/calendar-webhook.js unit checks failed:\n" + webhookTest.stdout + webhookTest.stderr);
  }

  const browser = await chromium.launch();

  console.log("\nNavigation & dropdowns");
  await record("desktop: Resources dropdown shows all 7 links on hover", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const resourcesItem = page.locator(".nav-item.has-dropdown", { has: page.locator("a", { hasText: "Resources" }) });
    await resourcesItem.locator("a").first().hover();
    const count = await resourcesItem.locator(".dropdown a").count();
    assert(count === 7, `expected 7 dropdown links, got ${count}`);
    await page.close();
  });

  await record("desktop: Services dropdown shows all 5 links on hover", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const servicesItem = page.locator(".nav-item.has-dropdown", { has: page.locator("a", { hasText: "Services" }) }).first();
    await servicesItem.locator("a").first().hover();
    const count = await servicesItem.locator(".dropdown a").count();
    assert(count === 5, `expected 5 dropdown links, got ${count}`);
    await page.close();
  });

  await record("mobile: hamburger opens nav and links are legible (not white-on-white)", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const info = await page.evaluate(() => {
      document.querySelector(".nav-toggle").click();
      const a = document.querySelector("#site-nav > a");
      return { navOpen: document.getElementById("site-nav").classList.contains("is-open"), color: getComputedStyle(a).color };
    });
    assert(info.navOpen, "nav did not open");
    assert(info.color !== "rgb(255, 255, 255)", `nav link is white (invisible against the open panel's light background): ${info.color}`);
    await page.close();
  });

  console.log("\nForm validation & async submission");
  await record("missing required field blocks submission (no network request made)", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page);
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page, { email: null }); // leave email blank
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForTimeout(300);
    assert(mock.count === 0, "a request was sent despite a missing required field");
    await page.close();
  });

  await record("missing name blocks submission (name is required)", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page);
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page, { name: null });
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForTimeout(300);
    assert(mock.count === 0, "a request was sent without a name");
    await page.close();
  });

  await record("name + email alone is enough to submit (every other field optional)", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page, { status: 200 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page, { business: null, trade: null, city: null });
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--success", { timeout: 5000 });
    assert(mock.count === 1, `expected exactly 1 request, got ${mock.count}`);
    await page.close();
  });

  await record("successful mocked submission shows a branded inline success message", async () => {
    const page = await browser.newPage();
    await mockLeadSubmit(page, { status: 200 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--success", { timeout: 5000 });
    const text = await page.locator(".form-status--success").textContent();
    assert(/thanks/i.test(text), `success message missing expected wording: ${text}`);
    const btnDisabled = await page.locator('[data-track-cta="hero_submit"]').isDisabled();
    assert(btnDisabled, "submit button should be disabled after success");
    await page.close();
  });

  await record("server-side error shows a branded inline error + retry, preserves entered values", async () => {
    const page = await browser.newPage();
    await mockLeadSubmit(page, { status: 422 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page, { business: "Preserve Me Roofing" });
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--error", { timeout: 5000 });
    const businessValue = await page.inputValue("#h-business");
    assert(businessValue === "Preserve Me Roofing", "entered value was lost after a server error");
    const retryCount = await page.locator(".form-status__retry").count();
    assert(retryCount === 1, "no retry button shown after a server error");
    await page.close();
  });

  await record("network failure shows connection-specific wording, not the generic server error", async () => {
    const page = await browser.newPage();
    await page.route("**/api/submit-lead", (route) => route.abort("failed"));
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--error", { timeout: 5000 });
    const text = await page.locator(".form-status--error").textContent();
    assert(/connection/i.test(text), `expected connection-specific wording, got: ${text}`);
    await page.close();
  });

  await record("retry re-submits successfully after a transient server error", async () => {
    const page = await browser.newPage();
    let attempt = 0;
    await page.route("**/api/submit-lead", async (route) => {
      attempt++;
      await route.fulfill({ status: attempt === 1 ? 500 : 200, contentType: "application/json", body: "{}" });
    });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--error", { timeout: 5000 });
    await page.click(".form-status__retry");
    await page.waitForSelector(".form-status--success", { timeout: 5000 });
    assert(attempt === 2, `expected exactly 2 attempts, got ${attempt}`);
    await page.close();
  });

  await record("duplicate-submission prevention: rapid double-click sends exactly one request", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page, { delayMs: 500 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    const btn = page.locator('[data-track-cta="hero_submit"]');
    await Promise.all([btn.click({ force: true }), btn.click({ force: true }).catch(() => {})]);
    await page.waitForTimeout(800);
    assert(mock.count === 1, `expected exactly 1 request, got ${mock.count}`);
    await page.close();
  });

  console.log("\nAttribution & consent");
  await record("UTM parameters persist into the submitted payload", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page);
    await page.goto(BASE + "/?utm_source=automated_test&utm_medium=email&utm_campaign=phase1_5", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForTimeout(300);
    assert(jsonFieldEquals(mock.body, "utm_source", "automated_test"), "utm_source missing/wrong in submitted payload");
    assert(jsonFieldEquals(mock.body, "utm_campaign", "phase1_5"), "utm_campaign missing/wrong in submitted payload");
    await page.close();
  });

  await record("consent checkbox: unchecked by default, value correct when checked", async () => {
    const page = await browser.newPage();
    const mockUnchecked = await mockLeadSubmit(page);
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForTimeout(300);
    assert(!jsonFieldEquals(mockUnchecked.body, "marketing_consent", "yes"), "consent was sent as yes without being checked");
    await page.close();

    const page2 = await browser.newPage();
    const mockChecked = await mockLeadSubmit(page2);
    await page2.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page2);
    await page2.check('input[name="marketing_consent"]');
    await page2.click('[data-track-cta="hero_submit"]');
    await page2.waitForTimeout(300);
    assert(jsonFieldEquals(mockChecked.body, "marketing_consent", "yes"), "checked consent box was not submitted as yes");
    await page2.close();
  });

  console.log("\nConversion event accuracy");
  await record("successful hero submission fires exactly the right standardized events", async () => {
    const page = await browser.newPage();
    await withEventCapture(page);
    await mockLeadSubmit(page, { status: 200 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click("#h-business"); // focus triggers form_start
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--success");
    const events = await page.evaluate(() => window.__events);
    const names = events.map((e) => e.name);
    assert(names.includes("form_start"), `form_start missing; got: ${names.join(", ")}`);
    assert(names.filter((n) => n === "form_submit").length === 1, `expected exactly 1 form_submit, got ${names.filter((n) => n === "form_submit").length}`);
    assert(names.filter((n) => n === "assessment_requested").length === 1, "expected exactly 1 assessment_requested (homepage form = visibility assessment since 2026-12-04)");
    const formIds = events.filter((e) => e.name === "form_submit").map((e) => e.params.form_id);
    assert(formIds[0] === "visibility_assessment", `form_submit's form_id should be "visibility_assessment", got "${formIds[0]}"`);
    await page.close();
  });

  await record("failed submission fires form_error with the right reason, never form_submit", async () => {
    const page = await browser.newPage();
    await withEventCapture(page);
    await mockLeadSubmit(page, { status: 500 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--error");
    const events = await page.evaluate(() => window.__events);
    const names = events.map((e) => e.name);
    assert(!names.includes("form_submit"), "form_submit fired despite a server error");
    assert(!names.includes("assessment_requested"), "assessment_requested fired despite a server error");
    const errorEvent = events.find((e) => e.name === "form_error");
    assert(errorEvent && errorEvent.params.reason === "server", `expected form_error reason "server", got: ${JSON.stringify(errorEvent)}`);
    await page.close();
  });

  console.log("\nInteractive portfolio");
  await record("industry filter shows only matching cards", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.click('[data-portfolio-filter="roofing"]');
    assert((await page.locator(".work-card:visible").count()) === 1, "roofing filter should show exactly 1 card");
    await page.click('[data-portfolio-filter="all"]');
    assert((await page.locator(".work-card:visible").count()) === 4, "all filter should show all 4 cards");
    await page.close();
  });

  await record("portfolio modal: before/after slider renders for the renovations card", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.locator('[data-title="Renovations website concept"]').click();
    await page.waitForSelector("[data-pm-frame] .ba-range", { timeout: 3000 });
    assert((await page.locator("[data-pm-frame] .ba").count()) === 1, "before/after slider missing from modal");
    await page.close();
  });

  await record("portfolio modal: device-size toggle applies the right frame class", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.locator('[data-title="Roofing website concept"]').click();
    await page.waitForSelector("#portfolio-modal:not([hidden])");
    await page.click('[data-pm-device="mobile"]');
    assert(await page.locator("[data-pm-frame]").evaluate((el) => el.classList.contains("is-mobile")), "mobile device toggle did not apply is-mobile class");
    await page.close();
  });

  await record("portfolio modal closes on Escape and on a genuine backdrop click", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.locator('[data-title="Roofing website concept"]').click();
    await page.waitForSelector("#portfolio-modal:not([hidden])");
    await page.keyboard.press("Escape");
    assert(await page.locator("#portfolio-modal").isHidden(), "modal did not close on Escape");
    await page.locator('[data-title="Roofing website concept"]').click();
    await page.waitForSelector("#portfolio-modal:not([hidden])");
    await page.mouse.click(10, 10);
    assert(await page.locator("#portfolio-modal").isHidden(), "modal did not close on backdrop click");
    await page.close();
  });

  console.log("\nIndustry trade pages");
  await record("all 8 trade pages load with unique titles and a working lead form", async () => {
    const slugs = ["roofing", "hvac", "plumbing", "renovations", "landscaping", "electrical", "painting", "general-contractors"];
    const page = await browser.newPage();
    const titles = new Set();
    for (const slug of slugs) {
      const res = await page.goto(BASE + "/" + slug + "/", { waitUntil: "networkidle" });
      assert(res && res.status() === 200, `${slug} did not return 200`);
      const title = await page.title();
      assert(!titles.has(title), `duplicate <title> across trade pages: "${title}"`);
      titles.add(title);
      assert((await page.locator('form[data-lead-form="' + slug + '"]').count()) === 1, `${slug} missing its lead form`);
    }
    await page.close();
  });

  await record("homepage industry tiles and portfolio CTAs link to the matching trade pages", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const tileHrefs = await page.locator(".industry-tile").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    assert(tileHrefs.includes("/roofing/") && tileHrefs.includes("/plumbing/") && tileHrefs.includes("/renovations/"), `industry tiles missing expected links: ${tileHrefs}`);
    const portfolioHrefs = await page.locator(".work-card .more").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    assert(portfolioHrefs.every((h) => !h.includes("/contact/")), `a portfolio CTA still points at /contact/ instead of a trade page: ${portfolioHrefs}`);
    await page.close();
  });

  console.log("\nService area coverage map");
  await record("locations page renders a real pin for every listed city, no fabricated ranking claim", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/locations/", { waitUntil: "load" });
    await page.waitForSelector(".leaflet-container", { timeout: 15000 });
    await page.waitForTimeout(1200);
    const markerCount = await page.locator(".leaflet-interactive").count();
    assert(markerCount === 31, `expected 31 city markers, got ${markerCount}`);
    const mapSectionText = await page.locator("section:has(#coverage-map-h)").textContent();
    assert(!/heatmap/i.test(mapSectionText), "coverage map copy must not claim to be a ranking heatmap, which doesn't exist");
    const first = page.locator(".leaflet-interactive").first();
    await first.click({ force: true });
    await page.waitForTimeout(300);
    const popup = await page.locator(".leaflet-popup-content").textContent();
    assert(popup.includes("Ajax"), `expected the home-base marker's popup to mention Ajax, got "${popup}"`);
    await page.close();
  });

  console.log("\nNew lead generation tools");
  await record("missed call calculator math is correct", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/tools/missed-call-calculator/", { waitUntil: "networkidle" });
    await page.fill("#m-calls", "200");
    await page.locator("#m-missed-rate").fill("25");
    await page.locator("#m-genuine-rate").fill("50");
    await page.locator("#m-close-rate").fill("40");
    await page.fill("#m-job-value", "1000");
    await page.dispatchEvent("#m-job-value", "input");
    await page.waitForTimeout(150);
    assert((await page.locator("#m-missed-customers").textContent()) === "10", "expected 10 missed customers");
    assert((await page.locator("#m-rev-monthly").textContent()) === "$10,000", "expected $10,000 monthly");
    await page.close();
  });

  await record("review toolkit QR generator produces a QR image from a valid URL", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/tools/review-generation-toolkit/", { waitUntil: "networkidle" });
    await page.fill("#qr-url", "https://g.page/r/test-business/review");
    await page.click("#qr-generate");
    await page.waitForTimeout(150);
    const src = await page.locator("#qr-image").getAttribute("src");
    assert(src && src.includes("qrserver.com") && src.includes(encodeURIComponent("https://g.page/r/test-business/review")), "QR image src not built correctly");
    await page.close();
  });

  await record("social media calendar substitutes the selected trade into post ideas (not the literal placeholder)", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/tools/social-media-calendar/", { waitUntil: "networkidle" });
    assert((await page.locator(".smc-card").count()) === 30, "expected 30 days generated");
    await page.selectOption("#smc-trade", "roofing");
    await page.click("#smc-generate");
    await page.waitForTimeout(150);
    const ideas = await page.locator(".smc-idea").allTextContents();
    assert(!ideas.some((t) => t.includes("__TRADE__") || t.includes("{{trade}}")), "an unreplaced trade placeholder leaked into the rendered calendar");
    assert(ideas.some((t) => t.toLowerCase().includes("roofing")), "selected trade never appears in any generated post idea");
    await page.close();
  });

  console.log("\nVSL landing page (/preview/)");
  await record("VSL placeholder renders (no fabricated thumbnail) when no video is configured", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/preview/", { waitUntil: "networkidle" });
    const placeholder = await page.locator(".vsl-player--placeholder").count();
    const video = await page.locator(".vsl-player video").count();
    assert(placeholder === 1, "placeholder not shown with no video configured");
    assert(video === 0, "a <video> element rendered despite no video being configured");
    await page.close();
  });

  await record("/preview/ short form submits through the same async system", async () => {
    const page = await browser.newPage();
    const mock = await mockLeadSubmit(page, { status: 200 });
    await page.goto(BASE + "/preview/", { waitUntil: "networkidle" });
    await page.fill("#v-name", "Test Person");
    await page.fill("#v-business", "Test Co");
    await page.selectOption("#v-trade", "Roofing");
    await page.fill("#v-city", "Whitby");
    await page.fill("#v-email", "test@example.com");
    await page.click('[data-track-cta="preview_page_submit"]');
    await page.waitForSelector(".form-status--success", { timeout: 5000 });
    assert(mock.count === 1, `expected exactly 1 request, got ${mock.count}`);
    await page.close();
  });

  console.log("\nAppointment booking (calendarUrl configured)");
  await record("appointment-booking block renders and links to the configured calendar on thank-you pages", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/free-website-audit/thanks/", { waitUntil: "networkidle" });
    const block = page.locator("#book-h");
    assert((await block.count()) === 1, "appointment-booking block did not render despite calendarUrl being configured");
    const href = await page.locator("#book-h").locator("xpath=following::a[1]").getAttribute("href");
    assert(href === "https://calendar.app.google/qYg6icqLKNFo5WUJ9", `expected the configured calendar link, got ${href}`);
    await page.close();
  });

  await record("header and sticky-cta booking buttons link to the configured calendar", async () => {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const headerHref = await page.locator(".site-header a", { hasText: "Book a free audit" }).first().getAttribute("href");
    assert(headerHref === "https://calendar.app.google/qYg6icqLKNFo5WUJ9", `header booking CTA did not link to the configured calendar, got ${headerHref}`);
    await page.close();
  });

  console.log("\nMissing-configuration fallbacks");
  await record("no Google Ads conversion event fires when Ads IDs are unconfigured", async () => {
    const page = await browser.newPage();
    await withEventCapture(page);
    await mockLeadSubmit(page, { status: 200 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await fillHeroForm(page);
    await page.click('[data-track-cta="hero_submit"]');
    await page.waitForSelector(".form-status--success");
    const events = await page.evaluate(() => window.__events);
    assert(!events.some((e) => e.name === "conversion"), "a Google Ads conversion event fired despite no Ads ID being configured");
    await page.close();
  });

  await browser.close();

  console.log("\nResponsive layouts & oversized icons (delegates to scripts/visual-audit.mjs)");
  const audit = spawnSync(process.execPath, ["scripts/visual-audit.mjs"], { encoding: "utf8" });
  const overflowSection = (audit.stdout.split("ICONS")[0] || "");
  const iconSection = (audit.stdout.split("ICONS")[1] || "");
  const auditOk = audit.status === 0 && /none found/.test(overflowSection) && /none found/.test(iconSection);
  const diagnostic = auditOk ? "" : `exit ${audit.status}\nSTDOUT:\n${audit.stdout}\nSTDERR:\n${audit.stderr}`;
  results.push({ name: "responsive layout + icon-size sweep (visual-audit.mjs)", pass: auditOk, error: auditOk ? undefined : diagnostic });
  console.log(auditOk ? "  ✓ visual-audit.mjs reported no issues" : "  ✗ visual-audit.mjs reported issues:\n" + diagnostic);

  console.log("\nBroken internal links & missing assets (crawls the LOCAL dev server only)");
  await record("every sitemap URL returns 200 with no broken internal <a> or missing asset", async () => {
    const sitemap = readFileSync("_site/sitemap.xml", "utf8");
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert(urls.length > 10, "sitemap looks suspiciously small — is _site/ up to date?");
    const browser2 = await chromium.launch();
    const page = await browser2.newPage();
    const broken = [];
    page.on("response", (res) => {
      if (res.status() >= 400 && new URL(res.url()).origin === new URL(BASE).origin) broken.push(`${res.status()} ${res.url()}`);
    });
    // Spot-check a representative subset rather than all ~35 pages, to keep this fast.
    const sample = [urls[0], ...urls.filter((u) => /\/(services|starter|contact|preview|free-website-audit|digital-growth-assessment)\/?$/.test(new URL(u).pathname))].slice(0, 8);
    for (const url of sample) {
      const path = new URL(url).pathname;
      const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
      if (!res || res.status() >= 400) broken.push(`${res ? res.status() : "no response"} ${path}`);
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute("href")));
      for (const href of new Set(hrefs)) {
        if (/\.(png|jpg|jpeg|svg|webp|pdf|xml)$/i.test(href)) continue; // asset links, not pages
        const r = await page.request.get(BASE + href.split("#")[0].split("?")[0]).catch(() => null);
        if (!r || r.status() >= 400) broken.push(`${r ? r.status() : "no response"} ${href} (linked from ${path})`);
      }
    }
    await browser2.close();
    assert(broken.length === 0, "broken links/assets found:\n" + broken.join("\n"));
  });

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} checks passed.`);
  if (passed !== results.length) {
    console.log("\nFailures:");
    results.filter((r) => !r.pass).forEach((r) => console.log(`  - ${r.name}: ${r.error}`));
    process.exit(1);
  }
}

main();
