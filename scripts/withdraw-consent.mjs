#!/usr/bin/env node
// Withdraw a contact's marketing consent by hand (e.g. they asked by phone or reply email):
// sets MARKETING_CONSENT=false and removes them from every opted-in list, which exits them from
// all promotional workflows immediately. Same logic as the Brevo webhook (lib/consent.js).
//
// Usage: node scripts/withdraw-consent.mjs <email> [reason]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { enforceConsent } from "../lib/consent.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const f of [".env.vercel", ".env"]) {
  try {
    for (const line of readFileSync(join(root, f), "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}

const [email, ...reasonParts] = process.argv.slice(2);
if (!email || !email.includes("@")) { console.error("Usage: node scripts/withdraw-consent.mjs <email> [reason]"); process.exit(2); }
if (!process.env.BREVO_API_KEY) { console.error("BREVO_API_KEY not found."); process.exit(1); }
const r = await enforceConsent(email, process.env.BREVO_API_KEY, { forceWithdraw: true, reason: reasonParts.join(" ") || "manual" });
if (r.action.startsWith("error")) { console.error("Failed:", r.action); process.exit(1); }
console.log(r.action === "noop_no_contact" ? "No Brevo contact with that email." :
  r.action === "noop_already_clean" ? "Already withdrawn and in no opted-in lists." :
  `Consent withdrawn. Removed from list ids: ${(r.removedListIds || []).join(", ") || "(none)"}.`);
