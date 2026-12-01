// One-off LIVE integration test: calls the real Brevo API through the actual handler, with a
// clearly-marked disposable test contact, then deletes it. Not part of the regular test suite
// (that stays fully mocked) — run by hand when you want to confirm the real API path end to end.
import { readFileSync } from "node:fs";

function loadEnvFile(path) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}
loadEnvFile(".env.vercel");
loadEnvFile(".env");

const TEST_EMAIL = "wcp-live-test-" + Date.now() + "@example.com";

const { default: handler } = await import("../api/submit-lead.js");

function fakeRes() {
  const state = {};
  return { res: { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; } }, state };
}

const { res, state } = fakeRes();
await handler({
  method: "POST",
  headers: { origin: "https://webconvertpro.com", accept: "application/json" },
  body: {
    email: TEST_EMAIL, name: "Live Test Contact", business: "WCP Live Test Co",
    trade: "roofing", city: "Ajax", source: "hero", submission_id: "live-test-" + Date.now(),
    submitted_at: new Date().toISOString(), marketing_consent: "no",
  },
  socket: { remoteAddress: "127.0.0.1" },
}, res);

console.log("Handler response:", state.status, JSON.stringify(state.json));

if (state.status !== 200) {
  console.log("FAILED — did not get a 200. Stopping before cleanup check.");
  process.exit(1);
}

// Verify the contact really exists in Brevo now.
const key = process.env.BREVO_API_KEY;
const check = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(TEST_EMAIL)}`, {
  headers: { "api-key": key, accept: "application/json" },
});
if (!check.ok) {
  console.log("FAILED — contact was not found in Brevo after the call:", check.status, await check.text());
  process.exit(1);
}
const contact = await check.json();
console.log("Confirmed in Brevo — attributes:", JSON.stringify(contact.attributes));
console.log("List IDs:", contact.listIds);

// Clean up — delete any deal this run created (form_type "hero" is deal-worthy), then the contact.
if (contact.attributes && contact.attributes.DEAL_ID) {
  const delDeal = await fetch(`https://api.brevo.com/v3/crm/deals/${contact.attributes.DEAL_ID}`, {
    method: "DELETE", headers: { "api-key": key, accept: "application/json" },
  });
  console.log("Deal cleanup status:", delDeal.status, delDeal.ok ? "(removed)" : "(FAILED TO REMOVE — delete manually in Brevo)");
}
const del = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(TEST_EMAIL)}`, {
  method: "DELETE",
  headers: { "api-key": key, accept: "application/json" },
});
console.log("Cleanup delete status:", del.status, del.ok ? "(removed)" : "(FAILED TO REMOVE — delete manually in Brevo)");
