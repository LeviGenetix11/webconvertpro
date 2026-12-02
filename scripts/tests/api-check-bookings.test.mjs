// Unit tests for api/check-bookings.js — auth edge cases are the priority here, since a real bug
// was found live during this feature's own deployment testing (see the comment in the handler).
import { readFileSync } from "node:fs";

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail });
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond ? "" : "\n    " + (detail || "")}`);
}

function fakeRes() {
  const state = {};
  return { res: { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; } }, state };
}

async function freshHandler() {
  const mod = await import(`../../api/check-bookings.js?t=${Date.now()}_${Math.random()}`);
  return mod.default;
}

async function run() {
  const saved = { ...process.env };

  // The actual bug found during deployment testing: CRON_SECRET unset means both sides of the
  // comparison become "Bearer undefined" unless explicitly guarded against.
  delete process.env.CRON_SECRET;
  {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler({ headers: { authorization: "Bearer undefined" } }, res);
    check("missing CRON_SECRET rejects even a literal 'Bearer undefined' header", state.status === 401, `got ${state.status}`);
  }
  {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler({ headers: {} }, res);
    check("missing CRON_SECRET rejects a request with no auth header at all", state.status === 401, `got ${state.status}`);
  }

  process.env.CRON_SECRET = "a-real-secret-value";
  {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    await handler({ headers: { authorization: "Bearer wrong-value" } }, res);
    check("wrong secret is rejected", state.status === 401, `got ${state.status}`);
  }
  {
    const handler = await freshHandler();
    const { res, state } = fakeRes();
    delete process.env.BREVO_API_KEY;
    delete process.env.GOOGLE_REFRESH_TOKEN;
    await handler({ headers: { authorization: "Bearer a-real-secret-value" } }, res);
    check("correct secret but missing Brevo/Google config fails gracefully (no crash)", state.status === 500, `got ${state.status}`);
  }

  process.env = saved;
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} api/check-bookings.js checks passed.`);
  if (passed !== results.length) process.exit(1);
}

run();
