// Unit tests for api/calendar-webhook.js and the push-channel helpers in lib/booking-sync.js.
// Google and Brevo are mocked via global.fetch; nothing here touches the network.
const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`);
}
function fakeRes() {
  const state = {};
  return { res: { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; } }, state };
}
const fresh = async (p) => import(`../../${p}?t=${Date.now()}_${Math.random()}`);
const json = (status, data) => ({ ok: status < 400, status, json: async () => data, text: async () => JSON.stringify(data) });

const BOOKING = {
  id: "evt1",
  description: "<b>Booked by</b>\nJane Doe\njane@example.com\n<br>",
  extendedProperties: { shared: { "goo.createdBySet": "default_cita" } },
};
const OTHER_EVENT = { id: "evt2", description: "Dentist", extendedProperties: {} };

async function withMock(fn, { calendarItems = [BOOKING, OTHER_EVENT], calendarStatus = 200, watchStatus = 200 } = {}) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), method: opts.method || "GET", body: opts.body });
    if (String(url).includes("oauth2.googleapis.com/token")) return json(200, { access_token: "at" });
    if (String(url).includes("/events/watch")) return json(watchStatus, { id: "ch1", expiration: String(Date.now() + 97200000) });
    if (String(url).includes("calendar/v3/calendars/primary/events")) return json(calendarStatus, { items: calendarItems });
    if (String(url).includes("api.brevo.com/v3/contacts")) return json(201, { id: 1 });
    return json(404, {});
  };
  try { await fn(calls); } finally { global.fetch = original; }
}

async function run() {
  const saved = { ...process.env };
  process.env.CRON_SECRET = "secret-under-test";
  process.env.BREVO_API_KEY = "brevo-test";
  process.env.GOOGLE_REFRESH_TOKEN = "rt";
  process.env.GOOGLE_CLIENT_ID = "cid";
  process.env.GOOGLE_CLIENT_SECRET = "cs";

  const lib = await fresh("lib/booking-sync.js");
  const token = lib.channelToken();
  check("channel token is derived from CRON_SECRET (64-char hex HMAC)", /^[0-9a-f]{64}$/.test(token));
  check("token check accepts the right token", lib.isValidChannelToken(token));
  check("token check rejects a wrong / missing / truncated token", !lib.isValidChannelToken("x".repeat(64)) && !lib.isValidChannelToken(undefined) && !lib.isValidChannelToken(token.slice(1)));
  check("token check rejects everything when CRON_SECRET is unset", !lib.isValidChannelToken(lib.channelToken("a"), ""));

  const handler = (await fresh("api/calendar-webhook.js")).default;
  const req = (headers, method = "POST") => ({ method, headers });

  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ "x-goog-resource-state": "exists" }), res);
    check("notification without a channel token is rejected 401 and does nothing", state.status === 401 && calls.length === 0);
  });
  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ "x-goog-channel-token": "forged", "x-goog-resource-state": "exists" }), res);
    check("forged channel token is rejected 401", state.status === 401 && calls.length === 0);
  });
  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({}, "GET"), res);
    check("GET is rejected 405", state.status === 405 && calls.length === 0);
  });
  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ "x-goog-channel-token": token, "x-goog-resource-state": "sync" }), res);
    check("the 'sync' handshake is acknowledged 200 without running a sync", state.status === 200 && state.json.handshake && calls.length === 0);
  });
  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await handler(req({ "x-goog-channel-token": token, "x-goog-resource-state": "exists", "x-goog-channel-id": "ch1" }), res);
    const list = calls.find((c) => c.url.includes("/events?"));
    const upserts = calls.filter((c) => c.url.includes("api.brevo.com/v3/contacts"));
    check("a valid change notification runs a sync and responds 200", state.status === 200 && state.json.ok);
    check("the webhook sync uses the short 2h lookback", list && (Date.now() - Date.parse(new URL(list.url).searchParams.get("updatedMin"))) < 2.1 * 3600_000);
    check("only the Appointment Schedule booking is sent to Brevo (other events ignored)", upserts.length === 1 && JSON.parse(upserts[0].body).email === "jane@example.com");
    const body = JSON.parse(upserts[0].body);
    check("the booker is marked booked and added to Consultation Leads (the exit list)", body.attributes.CONSULTATION_STATUS === "booked" && JSON.stringify(body.listIds) === "[10]");
  });
  await withMock(async () => {
    const { res, state } = fakeRes();
    await handler(req({ "x-goog-channel-token": token, "x-goog-resource-state": "exists" }), res);
    check("a Google API failure still returns 200 (no retry storm; daily cron is the backstop)", state.status === 200 && state.json.ok === false);
  }, { calendarStatus: 500 });

  // Cron: sync + channel renewal.
  const cron = (await fresh("api/check-bookings.js")).default;
  await withMock(async (calls) => {
    const { res, state } = fakeRes();
    await cron({ headers: { authorization: "Bearer secret-under-test" } }, res);
    const watch = calls.find((c) => c.url.includes("/events/watch"));
    const wb = watch && JSON.parse(watch.body);
    check("daily cron still syncs (26h lookback) and responds 200", state.status === 200 && state.json.updated === 1);
    check("daily cron opens a push channel to the production webhook with the signed token", wb && wb.type === "web_hook" && wb.address === "https://webconvertpro.com/api/calendar-webhook" && wb.token === token);
    check("the channel lives 27h so daily renewals overlap", wb && wb.params.ttl === String(27 * 3600));
  });
  await withMock(async () => {
    const { res, state } = fakeRes();
    await cron({ headers: { authorization: "Bearer secret-under-test" } }, res);
    check("a failed channel renewal does not fail the cron's sync", state.status === 200 && state.json.updated === 1 && state.json.watch.error);
  }, { watchStatus: 401 });

  process.env = saved;
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} calendar-webhook checks passed.`);
  if (passed !== results.length) process.exit(1);
}
run();
