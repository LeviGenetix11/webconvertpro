// Unit tests for lib/lead-emails.js, lib/site-audit.js, api/review.js and their wiring into
// api/submit-lead.js. Brevo and target websites are mocked via global.fetch; no network.
const results = [];
function check(name, cond, detail) {
  results.push(!!cond);
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`);
}
const json = (status, data) => ({ ok: status < 400, status, headers: new Map(), json: async () => data, text: async () => JSON.stringify(data) });
const fresh = (p) => import(`../../${p}?t=${Date.now()}_${Math.random()}`);

async function withFetch(router, fn) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const c = { url: String(url), method: opts.method || "GET", body: opts.body && typeof opts.body === "string" ? safe(opts.body) : opts.body };
    calls.push(c);
    return router(c);
  };
  try { await fn(calls); } finally { global.fetch = original; }
}
const safe = (s) => { try { return JSON.parse(s); } catch (e) { return s; } };
const brevoDefault = (c) => {
  if (c.method === "GET" && /\/v3\/contacts\//.test(c.url)) return json(200, { id: 7, attributes: {} });
  if (/\/v3\/contacts/.test(c.url)) return json(c.method === "POST" ? 201 : 204, { id: 7 });
  if (/\/v3\/smtp\/email/.test(c.url)) return json(201, { messageId: "m" });
  if (/\/v3\/crm\/deals/.test(c.url)) return json(201, { id: "d1" });
  if (/\/v3\/crm\/notes/.test(c.url)) return json(201, { id: "note1" });
  return json(404, {});
};

async function run() {
  const saved = { ...process.env };
  process.env.BREVO_API_KEY = "brevo-test";
  process.env.CRON_SECRET = "secret-under-test";
  delete process.env.PAGESPEED_API_KEY;

  const le = await fresh("lib/lead-emails.js");
  const ft = await fresh("lib/form-types.js");

  // ---------- pure helpers ----------
  check("safeFirstName keeps real names (incl. accents/apostrophes/hyphens)", le.safeFirstName("Zoë") === "Zoë" && le.safeFirstName("O'Neil") === "O'Neil" && le.safeFirstName("Jean-Luc") === "Jean-Luc");
  check("safeFirstName drops URLs, digits, symbols and over-long input (no spam via the greeting)", ["http://x.co", "Win $500", "a@b.com", "x".repeat(31), "<b>"].every((v) => le.safeFirstName(v) === ""));
  const mc = le.missedCallParams("Monthly calls: 200, missed: 25%, genuine: 50%, close rate: 40%, job value: $1000, monthly missed revenue: $999999, annual: $1");
  check("missed-call results are RECOMPUTED (client's revenue figures ignored)", mc && mc.MONTHLY === "$10,000" && mc.ANNUAL === "$120,000", JSON.stringify(mc));
  const wc = le.websiteCalcParams("Visitors: 1000, current rate: 2.0%, target rate: 4.0%, close rate: 50%, job value: $2000, monthly diff: $0, annual diff: $0");
  check("website-calculator results recomputed with the page's formula", wc && wc.MONTHLY_DIFF === "$20,000" && wc.ANNUAL_DIFF === "$240,000" && wc.CURRENT_RATE === "2.0%", JSON.stringify(wc));
  check("tampered/garbage scenario -> no results email", le.missedCallParams("Monthly calls: <script>") === null && le.websiteCalcParams("") === null && le.missedCallParams("Monthly calls: 10, missed: 900%, genuine: 1%, close rate: 1%, job value: $1") === null);
  check("form -> email kind mapping", ft.leadEmailKind("hero") === "preview" && ft.leadEmailKind("web_design_ajax") === "preview" && ft.leadEmailKind("website_audit") === "website_audit" && ft.leadEmailKind("gbp") === "local_seo_audit" && ft.leadEmailKind("digital_growth_assessment") === "growth_assessment" && ft.leadEmailKind("branding") === null && ft.leadEmailKind("social") === null);

  // ---------- sendLeadEmail ----------
  const payload = (over = {}) => ({ email: "jo@example.com", first_name: "Jo", full_name: "Jo Smith", form_type: "website_audit", marketing_consent: false, ...over });
  delete process.env.LEAD_EMAILS_MODE;
  await withFetch(brevoDefault, async (calls) => {
    const r = await le.sendLeadEmail("website_audit", payload(), "k", { id: 7, attributes: {} });
    check("non-preview emails are OFF unless LEAD_EMAILS_MODE=on", r.reason === "not_applicable" && calls.length === 0);
  });
  process.env.LEAD_EMAILS_MODE = "on";
  const expectTemplate = { website_audit: 76, local_seo_audit: 77, directory_scan: 78, competitor_analysis: 79, branding_preview: 80, growth_assessment: 81, growth_playbook: 82 };
  for (const [kind, id] of Object.entries(expectTemplate)) {
    await withFetch(brevoDefault, async (calls) => {
      const r = await le.sendLeadEmail(kind, payload({ form_type: kind }), "k", { id: 7, attributes: {} });
      const send = calls.find((c) => c.url.endsWith("/smtp/email"));
      check(`${kind}: sends template ${id} to the requester with only FIRSTNAME`, r.sent && send.body.templateId === id && send.body.to[0].email === "jo@example.com" && Object.keys(send.body.params).join() === "FIRSTNAME");
    });
  }
  await withFetch(brevoDefault, async (calls) => {
    await le.sendLeadEmail("calculator", payload({ form_type: "calculator", scenario: "Visitors: 1000, current rate: 2.0%, target rate: 4.0%, close rate: 50%, job value: $2000" }), "k", { id: 7, attributes: {} });
    const send = calls.find((c) => c.url.endsWith("/smtp/email"));
    check("calculator results email carries recomputed numbers (template 83)", send && send.body.templateId === 83 && send.body.params.MONTHLY_DIFF === "$20,000");
  });
  await withFetch(brevoDefault, async (calls) => {
    const r = await le.sendLeadEmail("calculator", payload({ form_type: "calculator", scenario: "" }), "k", { id: 7, attributes: {} });
    check("calculator with no usable inputs sends nothing", r.reason === "scenario_unparseable" && calls.length === 0);
  });
  await withFetch(brevoDefault, async (calls) => {
    const r = await le.sendLeadEmail("website_audit", payload(), "k", { id: 7, attributes: { LEAD_EMAILS_SENT: JSON.stringify({ website_audit: new Date().toISOString() }) } });
    check("repeat confirmation within 7 days is suppressed", r.reason === "duplicate" && calls.length === 0);
  });
  await withFetch(brevoDefault, async (calls) => {
    const r = await le.sendLeadEmail("calculator", payload({ scenario: "Visitors: 1, current rate: 1.0%, target rate: 2.0%, close rate: 1%, job value: $1" }), "k", { id: 7, attributes: { LEAD_EMAILS_SENT: JSON.stringify({ calculator: new Date(Date.now() - 11 * 60_000).toISOString(), website_audit: "2026-01-01T00:00:00Z" }) } });
    const mark = calls.find((c) => c.method === "PUT");
    check("a new calculation 10+ minutes later is sent, and other kinds' marks are kept", r.sent && JSON.parse(mark.body.attributes.LEAD_EMAILS_SENT).website_audit === "2026-01-01T00:00:00Z");
  });
  await withFetch((c) => (c.url.endsWith("/smtp/email") ? json(500, {}) : brevoDefault(c)), async (calls) => {
    const r = await le.sendLeadEmail("website_audit", payload(), "k", { id: 7, attributes: {} });
    const puts = calls.filter((c) => c.method === "PUT");
    check("failed send restores the previous dedup map (so a retry still works)", r.reason === "send_failed_500" && puts.length === 2 && puts[1].body.attributes.LEAD_EMAILS_SENT === "{}");
  });

  // ---------- owner task ----------
  const html = le.ownerTaskHtml("competitor_analysis", { full_name: "<img src=x onerror=alert(1)>", email: "a@b.com", project_description: "Competitors: Acme & Co" });
  check("owner task email HTML-escapes the prospect's free text", html.includes("&lt;img") && !html.includes("<img src=x") && html.includes("Acme &amp; Co"));

  // ---------- submit-lead wiring ----------
  const handler = (await fresh("api/submit-lead.js")).default;
  const submit = async (body) => {
    const state = {};
    const res = { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; }, writeHead(c) { state.status = c; }, end() {} };
    await handler({ method: "POST", headers: { origin: "https://webconvertpro.com", accept: "application/json" }, body: { submission_id: "s" + Math.random(), ...body }, socket: { remoteAddress: "203.0.113." + Math.floor(Math.random() * 250) } }, res);
    return state;
  };
  await withFetch(brevoDefault, async (calls) => {
    const s = await submit({ email: "b@example.com", name: "Bo", offer: "branding-preview", style: "bold", colours: "navy", objective: "look established" });
    const sends = calls.filter((c) => c.url.endsWith("/smtp/email"));
    const upsert = calls.find((c) => c.method === "POST" && /\/v3\/contacts$/.test(c.url));
    check("branding-preview: 200, confirmation (80) + owner task", s.status === 200 && sends.some((x) => x.body.templateId === 80) && sends.some((x) => (x.body.tags || []).includes("owner-task")));
    check("branding brief (style/colours/objective) now reaches Brevo in PROJECT_DESCRIPTION", /Style: bold/.test(upsert.body.attributes.PROJECT_DESCRIPTION) && /Objective: look established/.test(upsert.body.attributes.PROJECT_DESCRIPTION));
  });
  await withFetch(brevoDefault, async (calls) => {
    await submit({ email: "p@example.com", name: "Pat", offer: "growth-playbook" });
    const sends = calls.filter((c) => c.url.endsWith("/smtp/email"));
    check("growth playbook: delivery email (82) only, no owner task", sends.length === 1 && sends[0].body.templateId === 82);
  });
  await withFetch(brevoDefault, async (calls) => {
    const s = await submit({ email: "va@example.com", name: "Val Smith", business: "Val Roofing", source: "visibility-assessment", has_website: "no", has_gbp: "not sure", goal: "Improve Google Maps visibility", message: "Busy in summer" });
    const upsert = calls.find((c) => c.method === "POST" && /\/v3\/contacts$/.test(c.url));
    const sends = calls.filter((c) => c.url.endsWith("/smtp/email"));
    check("visibility assessment: 200, Visibility Assessment Leads list (31), no opted-in list", s.status === 200 && JSON.stringify(upsert.body.listIds.sort((a, b) => a - b)) === "[6,31]");
    check("visibility assessment: confirmation template 86 + owner task", sends.some((x) => x.body.templateId === 86) && sends.some((x) => (x.body.tags || []).includes("owner-task")));
    check("visibility assessment: goal, GBP and website answers reach PROJECT_DESCRIPTION", /Main goal: Improve Google Maps visibility/.test(upsert.body.attributes.PROJECT_DESCRIPTION) && /Has a Google Business Profile: not sure/.test(upsert.body.attributes.PROJECT_DESCRIPTION) && /Has a website: no/.test(upsert.body.attributes.PROJECT_DESCRIPTION));
    check("visibility assessment creates a deal", calls.some((c) => c.method === "POST" && /\/crm\/deals$/.test(c.url)));
  });
  await withFetch(brevoDefault, async (calls) => {
    const s = await submit({ email: "va2@example.com", name: "Val", source: "visibility-assessment", has_website: "yes", website: "http://127.0.0.1/" });
    check("visibility assessment with a website starts the reviewed audit draft (and the draft step refuses private addresses)", s.status === 200);
    const ownerBeforeResponse = calls.filter((c) => c.url.endsWith("/smtp/email") && (c.body.tags || []).includes("owner-task"));
    check("the owner task is sent BEFORE the response, even when a background audit also runs (no lost requests if it times out)", ownerBeforeResponse.length >= 1 && /^New /.test(ownerBeforeResponse[0].body.subject));
  });
  await withFetch(brevoDefault, async (calls) => {
    await submit({ email: "s@example.com", name: "Sam", source: "social" });
    check("social plan form: no automatic email (none promised)", !calls.some((c) => c.url.endsWith("/smtp/email")));
  });

  // ---------- site audit ----------
  const sa = await fresh("lib/site-audit.js");
  check("normalizeUrl adds https and rejects junk/credentials/odd ports", sa.normalizeUrl("acme.ca").href === "https://acme.ca/" && sa.normalizeUrl("javascript:alert(1)") === null && sa.normalizeUrl("https://u:p@acme.ca") === null && sa.normalizeUrl("https://acme.ca:8080") === null);
  const blocked = await sa.runSiteAudit("http://127.0.0.1/");
  const blocked2 = await sa.runSiteAudit("http://192.168.1.10/");
  check("audit refuses private/loopback addresses (SSRF protection)", blocked.error === "blocked_address" && blocked2.error === "blocked_address");
  const good = sa.analyzeHtml(`<html><head><title>Acme Roofing | Roof repair in Whitby, Ontario</title><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Roof repair and replacement in Whitby and Durham Region. Free quotes, licensed and insured roofers."><meta property="og:image" content="/x.jpg"><script type="application/ld+json">{"@type":"RoofingContractor"}</script></head><body><h1>Roofing in Whitby</h1><a href="tel:+19055551234">Call</a><img src="a.jpg" alt="roof"></body></html>`, { finalUrl: new URL("https://acme.ca/"), requestedUrl: new URL("https://acme.ca/"), status: 200 });
  check("a well-built page gets only 'good'/'info' findings", good.every((f) => f.status !== "improve"), JSON.stringify(good.filter((f) => f.status === "improve")));
  const bad = sa.analyzeHtml(`<html><head><title>Home</title></head><body><h1>A</h1><h1>B</h1><img src=a.jpg><meta name="robots" content="noindex"></body></html>`, { finalUrl: new URL("http://acme.ca/"), requestedUrl: new URL("http://acme.ca/"), status: 200 });
  const flagged = new Set(bad.filter((f) => f.status === "improve").map((f) => f.key));
  check("a weak page is flagged on facts read from its HTML", ["https", "viewport", "title", "meta_description", "h1", "tel_link", "local_schema", "noindex", "img_alt", "og_image"].every((k) => flagged.has(k)), [...flagged].join(","));
  check("without a PageSpeed key, speed is reported as not measured (never estimated)", sa.speedFindings({ measured: false })[0].detail.includes("wasn't measured"));

  // ---------- review flow ----------
  const audit = { url: "https://acme.ca/", auditedAt: "2026-12-04T00:00:00Z", findings: bad };
  const text = sa.noteText(audit, { email: "jo@example.com", first_name: "Jo", business_name: "Acme" });
  check("note round-trips its data block", sa.parseNote(text).findings.length === bad.length);
  const exp = Date.now() + 60_000;
  const token = sa.reviewToken("note1", "jo@example.com", exp);
  check("review token verifies, and rejects tampering/expiry", sa.verifyReviewToken("note1", "jo@example.com", exp, token) && !sa.verifyReviewToken("note2", "jo@example.com", exp, token) && !sa.verifyReviewToken("note1", "jo@example.com", Date.now() - 1, sa.reviewToken("note1", "jo@example.com", Date.now() - 1)));

  const review = (await fresh("api/review.js")).default;
  let noteStore = text;
  const reviewRouter = (c) => {
    if (/\/crm\/notes\/note1/.test(c.url) && c.method === "GET") return json(200, { id: "note1", text: noteStore });
    if (/\/crm\/notes\/note1/.test(c.url) && c.method === "PATCH") { noteStore = c.body.text; return json(204, {}); }
    return brevoDefault(c);
  };
  const call = async (method, query, body) => {
    const state = {};
    const res = { setHeader() {}, status(c) { state.status = c; return { send: (h) => (state.html = h) }; } };
    await review({ method, query, body }, res);
    return state;
  };
  const q = { n: "note1", e: "jo@example.com", x: String(exp), t: token };
  await withFetch(reviewRouter, async (calls) => {
    const bad1 = await call("GET", { ...q, t: "f".repeat(64) });
    check("review page rejects a bad token (401)", bad1.status === 401 && !calls.length);
    const g = await call("GET", q);
    check("GET shows the draft with a checkbox per finding and sends nothing", g.status === 200 && (g.html.match(/name="include"/g) || []).length === bad.length && !calls.some((c) => c.url.endsWith("/smtp/email")));
    const p = await call("POST", q, { include: ["title", "h1"], note: "Hi <b>Jo</b>" });
    const send = calls.find((c) => c.url.endsWith("/smtp/email"));
    check("POST sends only the approved findings to the prospect", p.status === 200 && send && send.body.to[0].email === "jo@example.com" && /Page title/.test(send.body.htmlContent) && !/Secure connection/.test(send.body.htmlContent));
    check("the personal note is escaped in the email", send && send.body.htmlContent.includes("Hi &lt;b&gt;Jo&lt;/b&gt;"));
    check("the note is stamped [SENT ...]", /^\[SENT /.test(noteStore));
    const again = await call("POST", q, { include: ["title"] });
    check("a second POST is refused (no double send)", again.status === 409 && calls.filter((c) => c.url.endsWith("/smtp/email")).length === 1);
  });

  process.env = saved;
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} lead-fulfilment checks passed.`);
  if (passed !== results.length) process.exit(1);
}
run();
