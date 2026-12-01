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

// Intercepts global fetch calls to Brevo's contacts endpoint; everything else passes through
// (there shouldn't be anything else in these tests, but this keeps the seam obvious).
async function withMockBrevoFetch(responder, fn) {
  const received = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    if (typeof url === "string" && url.includes("api.brevo.com/v3/contacts")) {
      received.push({ url, body: JSON.parse(options.body), headers: options.headers });
      return responder(received.length);
    }
    return originalFetch(url, options);
  };
  try {
    await fn(received);
  } finally {
    global.fetch = originalFetch;
  }
}

function okResponse(status = 201) {
  return { ok: status < 400, status, text: async () => "{}" };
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
