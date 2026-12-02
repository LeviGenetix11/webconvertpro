#!/usr/bin/env node
// Update a lead's PREVIEW_STATUS / CUSTOMER_STATUS / CONSULTATION_STATUS in Brevo, with the value
// checked against the fixed list the workflow exit conditions rely on (a typo like "Delivered " in
// Brevo's free-text field would silently never match an exit rule).
//
// Usage:
//   node scripts/set-lead-status.mjs <email> preview delivered
//   node scripts/set-lead-status.mjs <email> customer active_customer
//   node scripts/set-lead-status.mjs <email> consultation completed
//   node scripts/set-lead-status.mjs <email> show            (print current values, change nothing)
//
// Reads BREVO_API_KEY from the environment, .env.vercel or .env (never printed).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const f of [".env.vercel", ".env"]) {
  try {
    for (const line of readFileSync(join(root, f), "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}

export const STATUS_FIELDS = {
  preview: { attribute: "PREVIEW_STATUS", values: ["requested", "in_progress", "delivered"] },
  customer: { attribute: "CUSTOMER_STATUS", values: ["prospect", "active_customer", "past_customer"] },
  consultation: { attribute: "CONSULTATION_STATUS", values: ["not_booked", "booked", "completed"] },
};

async function main() {
  const [email, field, value] = process.argv.slice(2);
  const usage = `Usage: node scripts/set-lead-status.mjs <email> <${Object.keys(STATUS_FIELDS).join("|")}> <value>\n       node scripts/set-lead-status.mjs <email> show`;
  if (!email || !field || !email.includes("@")) { console.error(usage); process.exit(2); }
  const key = process.env.BREVO_API_KEY;
  if (!key) { console.error("BREVO_API_KEY not found."); process.exit(1); }
  const headers = { "api-key": key, accept: "application/json", "content-type": "application/json" };
  const url = `https://api.brevo.com/v3/contacts/${encodeURIComponent(email.trim().toLowerCase())}`;

  const getRes = await fetch(url, { headers });
  if (!getRes.ok) { console.error(`No Brevo contact found for that email (HTTP ${getRes.status}).`); process.exit(1); }
  const attrs = (await getRes.json()).attributes || {};
  if (field === "show") {
    for (const f of Object.values(STATUS_FIELDS)) console.log(`${f.attribute}: ${attrs[f.attribute] || "(empty)"}`);
    return;
  }
  const spec = STATUS_FIELDS[field];
  if (!spec) { console.error(`Unknown field "${field}".\n${usage}`); process.exit(2); }
  if (!spec.values.includes(value)) { console.error(`"${value}" isn't allowed for ${spec.attribute}. Use one of: ${spec.values.join(", ")}`); process.exit(2); }

  const putRes = await fetch(url, { method: "PUT", headers, body: JSON.stringify({ attributes: { [spec.attribute]: value } }) });
  if (!putRes.ok) { console.error(`Brevo rejected the update (HTTP ${putRes.status}): ${await putRes.text()}`); process.exit(1); }
  console.log(`${spec.attribute}: ${attrs[spec.attribute] || "(empty)"} -> ${value}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
