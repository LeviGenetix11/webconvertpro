// Unit tests for api/brevo-webhook.js + lib/consent.js (consent withdrawal). Brevo is mocked.
const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`);
}
function fakeRes() {
  const state = {};
  return { res: { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; } }, state };
}
const json = (status, data) => ({ ok: status < 400, status, json: async () => data, text: async () => JSON.stringify(data) });

async function withBrevo(contact, fn, { getStatus = 200, putStatus = 204 } = {}) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const method = opts.method || "GET";
    calls.push({ url: String(url), method, body: opts.body ? JSON.parse(opts.body) : undefined });
    if (method === "GET") return json(getStatus, contact);
    if (method === "PUT") return json(putStatus, {});
    return json(404, {});
  };
  try { await fn(calls); } finally { global.fetch = original; }
}

async function run() {
  const saved = { ...process.env };
  process.env.CRON_SECRET = "secret-under-test";
  process.env.BREVO_API_KEY = "brevo-test";
  const mod = await import(`../../api/brevo-webhook.js?t=${Date.now()}`);
  const handler = mod.default;
  const key = mod.webhookKey();
  const req = (body, k = key, method = "POST") => ({ method, query: k ? { key: k } : {}, url: "/api/brevo-webhook", headers: {}, body });
  const puts = (calls) => calls.filter((c) => c.method === "PUT");

  await withBrevo({}, async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "a@b.com" }, null), res);
    check("no key -> 401, nothing touched", state.status === 401 && calls.length === 0);
  });
  await withBrevo({}, async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "a@b.com" }, "f".repeat(64)), res);
    check("wrong key -> 401, nothing touched", state.status === 401 && calls.length === 0);
  });
  await withBrevo({}, async () => {
    const { res, state } = fakeRes();
    await handler(req({}, key, "GET"), res);
    check("GET -> 405", state.status === 405);
  });

  await withBrevo({ listIds: [6, 8, 23, 22], attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "Jane@Example.com" }), res);
    const p = puts(calls)[0];
    check("unsubscribe -> one contact update, 200", state.status === 200 && puts(calls).length === 1);
    check("unsubscribe sets MARKETING_CONSENT=false with timestamp and reason", p && p.body.attributes.MARKETING_CONSENT === false && !!p.body.attributes.CONSENT_WITHDRAWN_AT && p.body.attributes.CONSENT_WITHDRAWN_REASON === "unsubscribed");
    check("unsubscribe unlinks exactly the opted-in lists (23, 22), keeps CRM segments (6, 8)", p && JSON.stringify(p.body.unlinkListIds.sort()) === "[22,23]");
    check("email is normalized to lowercase in the API path", p && p.url.endsWith("jane%40example.com"));
  });
  await withBrevo({ listIds: [6, 24], attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "spam", email: "a@b.com" }), res);
    check("spam complaint is treated as withdrawal too", puts(calls)[0] && puts(calls)[0].body.attributes.MARKETING_CONSENT === false && puts(calls)[0].body.unlinkListIds[0] === 24);
  });
  await withBrevo({ listIds: [6, 8, 23], attributes: { MARKETING_CONSENT: false } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "contactUpdated", email: "a@b.com" }), res);
    const p = puts(calls)[0];
    check("contactUpdated with MARKETING_CONSENT=false removes opted-in lists", p && JSON.stringify(p.body.unlinkListIds) === "[23]");
    check("...without rewriting the attribute that's already false", p && !p.body.attributes);
  });
  await withBrevo({ listIds: [6, 8, 23], attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "contactUpdated", email: "a@b.com" }), res);
    check("contactUpdated for a consenting contact changes nothing", puts(calls).length === 0);
  });
  await withBrevo({ listIds: [6, 8, 23], attributes: {} }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "listAddition", email: "a@b.com" }), res);
    check("consent merely unset (never withdrawn) is NOT treated as withdrawal", puts(calls).length === 0);
  });
  await withBrevo({ listIds: [6, 26], attributes: { MARKETING_CONSENT: false } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "listAddition", email: "a@b.com" }), res);
    check("a withdrawn contact added to an opted-in list is removed again", puts(calls)[0] && puts(calls)[0].body.unlinkListIds[0] === 26);
  });
  await withBrevo({ listIds: [6, 8], attributes: { MARKETING_CONSENT: false } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "a@b.com" }), res);
    check("already withdrawn and clean -> no write (idempotent, no webhook loop)", puts(calls).length === 0);
  });
  await withBrevo({ listIds: [6, 23], attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res, state } = fakeRes();
    await handler(req([{ event: "opened", email: "a@b.com" }, { event: "unsubscribed", email: "a@b.com" }]), res);
    check("batched body: irrelevant events ignored, withdrawal processed", state.json.outcomes[0].action === "ignored" && puts(calls).length === 1);
  });
  await withBrevo({ listIds: [6, 23], emailBlacklisted: true, attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "contact_updated", email: "a@b.com" }), res);
    const p = puts(calls)[0];
    check("snake_case contact_updated on a BLOCKLISTED contact (real unsubscribe) withdraws consent", p && p.body.attributes.MARKETING_CONSENT === false && p.body.attributes.CONSENT_WITHDRAWN_REASON === "blocklisted" && p.body.unlinkListIds[0] === 23);
  });
  await withBrevo({ listIds: [6, 25], attributes: { MARKETING_CONSENT: true } }, async (calls) => {
    const { res } = fakeRes();
    await handler(req({ event: "unsubscribe", email: "a@b.com" }), res);
    check("'unsubscribe' (singular spelling) is handled as a withdrawal", puts(calls)[0] && puts(calls)[0].body.unlinkListIds[0] === 25);
  });

  await withBrevo({}, async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "gone@b.com" }), res);
    check("unknown contact -> 200, no write", state.status === 200 && puts(calls).length === 0);
  }, { getStatus: 404 });
  await withBrevo({ listIds: [23], attributes: { MARKETING_CONSENT: true } }, async () => {
    const { res, state } = fakeRes();
    await handler(req({ event: "unsubscribed", email: "a@b.com" }), res);
    check("a failed Brevo write still returns 200 with the error logged (no retry storm)", state.status === 200 && state.json.outcomes[0].action === "error_write_500");
  }, { putStatus: 500 });

  process.env = saved;
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} brevo-webhook checks passed.`);
  if (passed !== results.length) process.exit(1);
}
run();
