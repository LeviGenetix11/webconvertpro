// Unit-style tests for api/submit-lead.js, run as plain Node (no browser, no real Make.com call).
// A disposable local HTTP server stands in for the Make webhook so we can inspect exactly what
// gets forwarded, without ever touching the real MAKE_WEBHOOK_URL.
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

async function withMockMakeServer(fn) {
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
    await fn(received);
  } finally {
    server.close();
  }
}

async function run() {
  // Fresh module instance per server so each test's rate-limit/dedup maps start empty.
  const freshHandler = async () => {
    const mod = await import(`../../api/submit-lead.js?t=${Date.now()}_${Math.random()}`);
    return mod.default;
  };

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "a@b.com", _hp: "I am a bot" } }), res);
    check("honeypot-filled submission never reaches Make", received.length === 0, `expected 0 forwarded requests, got ${received.length}`);
    check("honeypot-filled submission still responds 200 (don't tip off the bot)", state.status === 200);
  });

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "not-an-email" } }), res);
    check("invalid email is rejected with 400", state.status === 400, `got status ${state.status}`);
    check("invalid email never reaches Make", received.length === 0);
  });

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://evil-example.com", body: { email: "a@b.com" } }), res);
    check("disallowed origin is rejected with 403", state.status === 403, `got status ${state.status}`);
    check("disallowed-origin submission never reaches Make", received.length === 0);
  });

  await withMockMakeServer(async (received) => {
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
    check("valid submission is forwarded to Make and responds 200", received.length === 1 && state.status === 200, `received=${received.length} status=${state.status}`);
    const p = received[0] || {};
    check("name is split into first_name/last_name", p.first_name === "Jane" && p.last_name === "Doe", JSON.stringify(p));
    check("full_name preserved", p.full_name === "Jane Doe");
    check("form_type falls back to lead_source/source when not sent explicitly", p.form_type === "hero" && p.lead_source === "hero");
    check("consent fields populate when marketing_consent=yes", p.marketing_consent === true && p.consent_wording_version === "v1" && !!p.consent_timestamp);
    check("business_location reads from city", p.business_location === "Whitby");
    check("no raw IP or honeypot field leaks into the forwarded payload", p.ip === undefined && p._hp === undefined);
  });

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "a@b.com", marketing_consent: "no" } }), res);
    const p = received[0] || {};
    check("consent fields are blank/false when consent was not given", p.marketing_consent === false && p.consent_timestamp === "" && p.consent_wording_version === "");
  });

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const results429 = [];
    for (let i = 0; i < 10; i++) {
      const { res, state } = fakeRes();
      await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: `a${i}@b.com` }, ip: "203.0.113.9" }), res);
      results429.push(state.status);
    }
    check("rate limiting kicks in after repeated rapid requests from the same IP", results429.includes(429), `statuses: ${results429.join(",")}`);
  });

  await withMockMakeServer(async (received) => {
    const handler = await freshHandler();
    const body = { email: "dup@example.com", submission_id: "same-id-123" };
    const { res: res1, state: state1 } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body }), res1);
    const { res: res2, state: state2 } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body }), res2);
    check("duplicate submission_id is deduped, not forwarded twice", received.length === 1, `forwarded ${received.length} times`);
    check("both duplicate responses still look successful to the client", state1.status === 200 && state2.status === 200);
  });

  await (async () => {
    delete process.env.MAKE_WEBHOOK_URL;
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler(fakeReq({ origin: "https://webconvertpro.com", body: { email: "a@b.com" } }), res);
    check("missing MAKE_WEBHOOK_URL fails gracefully (no crash, clear error)", state.status >= 500, `got status ${state.status}`);
  })();

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} api/submit-lead.js checks passed.`);
  if (passed !== results.length) process.exit(1);
}

run();
