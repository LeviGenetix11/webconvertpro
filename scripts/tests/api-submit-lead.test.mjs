// Unit-style tests for api/submit-lead.js, run as plain Node (no browser, no real Brevo/Make call).
// Brevo calls are intercepted by monkey-patching global.fetch (the Brevo URL is fixed in the
// handler, unlike the old Make webhook URL, which was configurable via env var and is still
// tested that way for the one remaining fallback-path test).
import http from "node:http";

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`);
}

function fakeReq({ method = "POST", origin, body = {}, ip = "198.51.100.1" } = {}) {
  return {
    method,
    headers: { origin, accept: "application/json" },
    body,
    socket: { remoteAddress: ip },
  };
}

function fakeRes() {
  const state = { status: null, json: null, redirect: null };
  const res = {
    setHeader() {},
    status(code) { state.status = code; return { json: (obj) => { state.json = obj; } }; },
    writeHead(code, headers) { state.status = code; state.redirect = headers && headers.Location; },
    end() {},
  };
  return { res, state };
}

async function freshHandler() {
  const mod = await import(`../../api/submit-lead.js?t=${Date.now()}_${Math.random()}`);
  return mod.default;
}

// Full mock of every Brevo endpoint api/submit-lead.js calls: the contact upsert, the dedup-check
// GET and mark-DEAL_ID PUT (both /v3/contacts/{email}), and the deal POST. Everything else (there
// shouldn't be anything else) passes through to the real fetch, which would surface loudly as a
// real network call failing in a test — the opposite of silently mocked, so any gap here is obvious.
// `router(method, url, bodyObj)` returns a plain JS value to respond with (or throws to simulate a
// non-ok status via the `respond` helper below) — override per test for the scenario under test.
function jsonResponse(status, data) {
  return { ok: status < 400, status, json: async () => data, text: async () => JSON.stringify(data) };
}

const defaultRouter = (method, url) => {
  if (method === "POST" && /\/v3\/contacts$/.test(url)) return jsonResponse(201, { id: 1 });
  if (method === "GET" && /\/v3\/contacts\//.test(url)) return jsonResponse(200, { id: 1, attributes: {} });
  if (method === "POST" && /\/v3\/crm\/deals$/.test(url)) return jsonResponse(201, { id: "deal-1" });
  if (method === "PUT" && /\/v3\/contacts\//.test(url)) return jsonResponse(204, {});
  return jsonResponse(404, { message: "unhandled route in test mock: " + method + " " + url });
};

async function withMockBrevo(router, fn) {
  const received = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options = {}) => {
    if (typeof url === "string" && url.includes("api.brevo.com")) {
      const method = options.method || "GET";
      const bodyObj = options.body ? JSON.parse(options.body) : undefined;
      received.push({ method, url, body: bodyObj, headers: options.headers });
      return router(method, url, bodyObj, options.headers);
    }
    return originalFetch(url, options);
  };
  try {
    await fn(received);
  } finally {
    global.fetch = originalFetch;
  }
}

// Back-compat shim for the many existing tests that only care about the contact-upsert call and
// pass a simple (n) => status responder — they get the default router for every other endpoint.
// `upsertOnly` is built incrementally as real upsert calls happen (not filtered after the fact),
// since filtering a snapshot taken before any fetch has fired would always see an empty array.
async function withMockBrevoFetch(responder, fn) {
  const upsertOnly = [];
  await withMockBrevo((method, url, bodyObj, headers) => {
    if (method === "POST" && /\/v3\/contacts$/.test(url)) {
      upsertOnly.push({ method, url, body: bodyObj, headers });
      const r = responder(upsertOnly.length);
      return r.json ? r : jsonResponse(r.status, {});
    }
    return defaultRouter(method, url, bodyObj);
  }, () => fn(upsertOnly));
}

function okResponse(status = 201) {
  return { status };
}

async function run() {
  const savedBrevoKey = process.env.BREVO_API_KEY;
  const savedMakeUrl = process.env.MAKE_WEBHOOK_URL;
  process.env.BREVO_API_KEY = "test-key-not-real";
  delete process.env.MAKE_WEBHOOK_URL;

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "a@b.com", _hp: "I am a bot" } }), res);
    check("honeypot-filled submission never reaches Brevo", received.length === 0, `expected 0 calls, got ${received.length}`);
    check("honeypot-filled submission still responds 200 (don't tip off the bot)", state.status === 200);
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "not-an-email" } }), res);
    check("invalid email is rejected with 400", state.status === 400, `got status ${state.status}`);
    check("invalid email never reaches Brevo", received.length === 0);
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://evil-example.com", body: { email: "a@b.com" } }), res);
    check("disallowed origin is rejected with 403", state.status === 403, `got status ${state.status}`);
    check("disallowed-origin submission never reaches Brevo", received.length === 0);
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({
      origin: "https://webconvertpro.com",
      body: {
        email: "jane@example.com", name: "Jane Doe", phone: "4165551234", business: "Jane's Roofing",
        trade: "roofing", city: "Whitby", website: "janesroofing.ca", source: "hero",
        submission_id: "test-sub-1", submitted_at: "2026-12-01T00:00:00.000Z",
        utm_source: "google", marketing_consent: "yes", consent_timestamp: "2026-12-01T00:00:01.000Z",
      },
    }), res);
    check("valid submission reaches Brevo and responds 200", received.length === 1 && state.status === 200, `received=${received.length} status=${state.status}`);
    const sent = received[0] || {};
    check("request goes to the contacts endpoint with the api-key header", sent.url === "https://api.brevo.com/v3/contacts" && sent.headers["api-key"] === "test-key-not-real");
    check("updateEnabled is set so repeat submissions upsert rather than fail", sent.body.updateEnabled === true);
    const attrs = (sent.body && sent.body.attributes) || {};
    check("name is split into FIRSTNAME/LASTNAME attributes", attrs.FIRSTNAME === "Jane" && attrs.LASTNAME === "Doe", JSON.stringify(attrs));
    check("business/industry/location map to the right Brevo attributes", attrs.BUSINESS_NAME === "Jane's Roofing" && attrs.INDUSTRY === "roofing" && attrs.BUSINESS_LOCATION === "Whitby");
    check("consent attributes populate when marketing_consent=yes", attrs.MARKETING_CONSENT === true && attrs.CONSENT_WORDING_VERSION === "v1" && !!attrs.CONSENT_TIMESTAMP);
    check("no empty-string attributes are sent (keeps the payload lean)", !("PROJECT_BUDGET" in attrs), "PROJECT_BUDGET should be omitted when blank");
    check("includes All Website Leads (6) and the hero segment list (8) and the opted-in list (23) since consent=yes", JSON.stringify(sent.body.listIds.sort((a, b) => a - b)) === JSON.stringify([6, 8, 23]), JSON.stringify(sent.body.listIds));
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const { res } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "noconsent@example.com", source: "hero", marketing_consent: "no" } }), res);
    const sent = received[0] || {};
    check("opted-in list (23) is excluded when marketing_consent is not yes", !(sent.body.listIds || []).includes(23), JSON.stringify(sent.body.listIds));
    check("segment list (8) is still included regardless of consent", (sent.body.listIds || []).includes(8));
    check("an unticked consent box does NOT write MARKETING_CONSENT=false (would overwrite earlier consent)", !("MARKETING_CONSENT" in (sent.body.attributes || {})), JSON.stringify(sent.body.attributes));
  });

  await withMockBrevo((method, url, bodyObj) => {
    if (method === "POST" && /\/v3\/crm\/deals$/.test(url)) return jsonResponse(400, { message: "should not be called" });
    return defaultRouter(method, url, bodyObj);
  }, async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "nodealform@example.com", source: "growth_playbook" } }), res);
    const dealCalls = received.filter((r) => r.method === "POST" && /\/v3\/crm\/deals$/.test(r.url));
    check("a non-deal-worthy form type (resource download) never creates a deal", dealCalls.length === 0, `status=${state.status}`);
    check("the main response still succeeds even with the deals-endpoint trap route in place", state.status === 200);
  });

  await withMockBrevo(defaultRouter, async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "dealworthy@example.com", name: "Pat Roofer", business: "Pat's Roofing", source: "hero" } }), res);
    const dealCalls = received.filter((r) => r.method === "POST" && /\/v3\/crm\/deals$/.test(r.url));
    const markCalls = received.filter((r) => r.method === "PUT" && /\/v3\/contacts\//.test(r.url));
    check("a deal-worthy form type (hero) creates exactly one deal", dealCalls.length === 1, `created ${dealCalls.length}`);
    check("the deal is named after the business, not the raw email", dealCalls[0] && dealCalls[0].body.name === "Pat's Roofing");
    check("the deal is linked to the contact id from the dedup-check lookup", dealCalls[0] && JSON.stringify(dealCalls[0].body.linkedContactsIds) === "[1]");
    check("the contact is marked with the new DEAL_ID afterward", markCalls.length === 1 && markCalls[0].body.attributes.DEAL_ID === "deal-1");
    check("the main response still succeeds", state.status === 200);
  });

  await withMockBrevo((method, url) => {
    if (method === "GET" && /\/v3\/contacts\//.test(url)) return jsonResponse(200, { id: 1, attributes: { DEAL_ID: "already-exists-1" } });
    return defaultRouter(method, url);
  }, async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "repeatcustomer@example.com", source: "preview" } }), res);
    const dealCalls = received.filter((r) => r.method === "POST" && /\/v3\/crm\/deals$/.test(r.url));
    check("a contact that already has a DEAL_ID is never given a second deal", dealCalls.length === 0, `created ${dealCalls.length}`);
    check("the main response still succeeds even when deal-dedup skips deal creation", state.status === 200);
  });

  await withMockBrevo((method, url) => {
    if (method === "GET" && /\/v3\/contacts\//.test(url)) return jsonResponse(500, { message: "down" });
    return defaultRouter(method, url);
  }, async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "dealcheckdown@example.com", source: "hero" } }), res);
    check("the main lead-capture response still succeeds even if the deal dedup-check call fails", state.status === 200, `status=${state.status}`);
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const resultsPerRequest = [];
    for (let i = 0; i < 10; i++) {
      const { res, state } = fakeRes();
      await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: `a${i}@b.com`, source: "hero" }, ip: "203.0.113.9" }), res);
      resultsPerRequest.push(state.status);
    }
    check("rate limiting kicks in after repeated rapid requests from the same IP", resultsPerRequest.includes(429), `statuses: ${resultsPerRequest.join(",")}`);
  });

  await withMockBrevoFetch(() => okResponse(201), async (received) => {
    const handler = await freshHandler();
    const body = { email: "dup@example.com", source: "hero", submission_id: "same-id-123" };
    const { res: res1, state: state1 } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body }), res1);
    const { res: res2, state: state2 } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body }), res2);
    check("duplicate submission_id is deduped, not sent to Brevo twice", received.length === 1, `sent ${received.length} times`);
    check("both duplicate responses still look successful to the client", state1.status === 200 && state2.status === 200);
  });

  // Brevo 500 once, then succeeds on the automatic retry.
  await withMockBrevoFetch((n) => (n === 1 ? okResponse(500) : okResponse(201)), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "retry@example.com", source: "hero" } }), res);
    check("a transient 5xx from Brevo is retried once automatically and still succeeds", received.length === 2 && state.status === 200, `calls=${received.length} status=${state.status}`);
  });

  // A 4xx (e.g. bad request) should NOT be retried — it won't fix itself.
  await withMockBrevoFetch(() => okResponse(400), async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "badrequest@example.com", source: "hero" } }), res);
    check("a 4xx from Brevo is NOT retried", received.length === 1, `expected exactly 1 call, got ${received.length}`);
    check("a 4xx from Brevo surfaces as a server-side error to the client", state.status === 400);
  });

  // ---------- Form-type normalization / routing (fixed 2026-12-02) ----------
  const listIdsFor = async (body) => {
    let ids = null;
    await withMockBrevoFetch(() => okResponse(201), async (received) => {
      const handler = await freshHandler();
      const { res } = fakeRes();
      await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: `route${Math.random()}@example.com`, ...body } }), res);
      ids = ((received[0] || {}).body || {}).listIds || [];
    });
    return ids.sort((a, b) => a - b);
  };
  check("hyphenated offer 'website-audit' reaches Website Audit Leads (9) + opted-in (26)", JSON.stringify(await listIdsFor({ offer: "website-audit", marketing_consent: "yes" })) === "[6,9,26]");
  check("hyphenated 'missed-call-calculator' reaches Website Design Leads (11)", (await listIdsFor({ source: "missed-call-calculator" })).includes(11));
  for (const src of ["contact", "home", "services", "starter", "custom", "locations", "web-design-ajax", "web-design-oshawa"]) {
    check(`preview-offer form '${src}' reaches Free Website Preview Leads (8) and, with consent, (23)`, JSON.stringify(await listIdsFor({ source: src, marketing_consent: "yes" })) === "[6,8,23]");
  }
  check("'gbp' form reaches Local SEO Leads (12)", (await listIdsFor({ source: "gbp" })).includes(12));

  // ---------- Transactional preview confirmation ----------
  const savedMode = process.env.PREVIEW_CONFIRMATION_MODE;
  const isSend = (r) => r.method === "POST" && /\/v3\/smtp\/email$/.test(r.url);
  const confirmRouter = (overrides = {}) => (method, url, bodyObj) => {
    if (method === "POST" && /\/v3\/smtp\/email$/.test(url)) return overrides.send ? overrides.send() : jsonResponse(201, { messageId: "m1" });
    if (method === "GET" && /\/v3\/contacts\//.test(url) && overrides.contact) return overrides.contact();
    return defaultRouter(method, url, bodyObj);
  };
  async function submitWith(mode, body, overrides) {
    if (mode === undefined) delete process.env.PREVIEW_CONFIRMATION_MODE; else process.env.PREVIEW_CONFIRMATION_MODE = mode;
    let out;
    await withMockBrevo(confirmRouter(overrides), async (received) => {
      const handler = await freshHandler();
      const { res, state } = fakeRes();
      await handler(fakeReq({ origin: "https://webconvertpro.com", ip: `192.0.2.${Math.floor(Math.random() * 250)}`, body: { email: "conf@example.com", name: "Sam Lee", ...body } }), res);
      out = { received, state, sends: received.filter(isSend), puts: received.filter((r) => r.method === "PUT") };
    });
    return out;
  }

  let r = await submitWith(undefined, { source: "hero", marketing_consent: "no" });
  check("confirmation is OFF by default (env unset): no transactional send", r.sends.length === 0 && r.state.status === 200);

  r = await submitWith("all", { source: "hero", marketing_consent: "no" });
  check("mode=all: a non-consenting preview request gets exactly one confirmation", r.sends.length === 1, `sends=${r.sends.length}`);
  check("confirmation uses template 70, the lead's email, and params.FIRSTNAME", r.sends[0] && r.sends[0].body.templateId === 70 && r.sends[0].body.to[0].email === "conf@example.com" && r.sends[0].body.params.FIRSTNAME === "Sam");
  const markPut = r.puts.find((p) => p.body.attributes.PREVIEW_CONFIRMATION_SENT);
  check("contact is marked PREVIEW_CONFIRMATION_SENT before sending, and PREVIEW_STATUS=requested when empty", !!markPut && markPut.body.attributes.PREVIEW_STATUS === "requested" && r.received.indexOf(markPut) < r.received.indexOf(r.sends[0]));
  check("non-consenting lead is still NOT added to the opted-in workflow list (23)", !r.received[0].body.listIds.includes(23));

  r = await submitWith("all", { source: "hero", marketing_consent: "yes" });
  check("mode=all: a consenting preview request also gets exactly one confirmation", r.sends.length === 1);

  r = await submitWith("non_consent", { source: "hero", marketing_consent: "yes" });
  check("mode=non_consent: consenting lead gets NO backend confirmation (workflow sends it)", r.sends.length === 0);
  r = await submitWith("non_consent", { source: "contact", marketing_consent: "no" });
  check("mode=non_consent: non-consenting lead from a preview-offer form gets one", r.sends.length === 1);

  r = await submitWith("all", { source: "hero" }, { contact: () => jsonResponse(200, { id: 1, attributes: { PREVIEW_CONFIRMATION_SENT: new Date(Date.now() - 3600_000).toISOString() } }) });
  check("a repeat submission within 7 days gets no second confirmation", r.sends.length === 0 && r.state.status === 200);
  r = await submitWith("all", { source: "hero" }, { contact: () => jsonResponse(200, { id: 1, attributes: { PREVIEW_CONFIRMATION_SENT: new Date(Date.now() - 8 * 86400_000).toISOString() } }) });
  check("a submission more than 7 days later does get a new confirmation", r.sends.length === 1);
  r = await submitWith("all", { source: "hero" }, { contact: () => jsonResponse(200, { id: 1, attributes: { PREVIEW_STATUS: "delivered" } }) });
  const mp = r.puts.find((p) => p.body.attributes.PREVIEW_CONFIRMATION_SENT);
  check("an existing PREVIEW_STATUS (e.g. delivered) is never overwritten", mp && !("PREVIEW_STATUS" in mp.body.attributes));

  r = await submitWith("all", { source: "growth-playbook" });
  check("non-preview forms (resource downloads) never get the preview confirmation", r.sends.length === 0);

  r = await submitWith("all", { source: "hero" }, { send: () => jsonResponse(500, { message: "down" }) });
  check("a failed send never fails the captured lead (still 200)", r.state.status === 200);
  check("a failed send clears the dedup mark so a genuine retry still gets a confirmation", r.puts.some((p) => p.body.attributes.PREVIEW_CONFIRMATION_SENT === ""));

  r = await submitWith("all", { source: "hero" }, { send: () => { throw new Error("network"); } });
  check("a thrown network error on send never fails the captured lead", r.state.status === 200);

  r = await submitWith("all", { source: "hero" }, { contact: () => jsonResponse(500, {}) });
  check("if the contact can't be read, no confirmation is sent (no blind duplicate) and the lead still succeeds", r.sends.length === 0 && r.state.status === 200);

  r = await submitWith("all", { source: "hero", name: "" });
  check("a blank name sends an empty FIRSTNAME so the template's 'there' fallback applies", r.sends[0] && r.sends[0].body.params.FIRSTNAME === "");

  if (savedMode === undefined) delete process.env.PREVIEW_CONFIRMATION_MODE; else process.env.PREVIEW_CONFIRMATION_MODE = savedMode;

  delete process.env.BREVO_API_KEY;
  await (async () => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "a@b.com", source: "hero" } }), res);
    check("missing both BREVO_API_KEY and MAKE_WEBHOOK_URL fails gracefully (no crash, clear error)", state.status >= 500, `got status ${state.status}`);
  })();

  // Rollback path: no BREVO_API_KEY, but MAKE_WEBHOOK_URL set — falls back to the Make.com webhook.
  await (async () => {
    const received = [];
    const server = http.createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        received.push(JSON.parse(data || "{}"));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end('{"accepted":true}');
      });
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    process.env.MAKE_WEBHOOK_URL = `http://127.0.0.1:${port}/`;
    try {
      const handler = await freshHandler();
      const { res, state } = fakeRes();
      await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "fallback@example.com", source: "hero" } }), res);
      check("with no BREVO_API_KEY but MAKE_WEBHOOK_URL set, falls back to Make.com automatically", received.length === 1 && state.status === 200, `forwarded=${received.length} status=${state.status}`);
    } finally {
      server.close();
    }
  })();

  if (savedBrevoKey) process.env.BREVO_API_KEY = savedBrevoKey; else delete process.env.BREVO_API_KEY;
  if (savedMakeUrl) process.env.MAKE_WEBHOOK_URL = savedMakeUrl; else delete process.env.MAKE_WEBHOOK_URL;

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} api/submit-lead.js checks passed.`);
  if (passed !== results.length) process.exit(1);
}

run();
