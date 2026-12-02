#!/usr/bin/env node
// One-shot cutover for the hand-built "WCP — Free Website Preview Nurture #1" workflow (id 1).
//
// Does two things in a single PUT /v3/automation/workflows/1:
//   1. Drops the "confirm" email step. The confirmation now comes from api/submit-lead.js
//      (transactional template txn.preview_confirm), so the workflow would otherwise double it.
//   2. Re-points every remaining email at the ORIGINAL templates (2–6). Brevo then makes fresh
//      workflow copies from them, which carry every 2026-12-02 fix (sender name, "Hi there,"
//      fallback, logo ?v=2, new Day 1 copy). This replaces hand-editing the 6 stale copies (36–41).
//
// Timing is unchanged: Day 1 still lands 1 day after enrollment (the old confirm step had no delay).
//
// Usage:
//   node brevo-setup/cutover-wf1.mjs            Dry run: prints the current and new step lists.
//   node brevo-setup/cutover-wf1.mjs --apply    Performs the PUT. Run it together with setting
//                                                PREVIEW_CONFIRMATION_MODE=all in production, never
//                                                one without the other (see BREVO-MANUAL-ACTIONS.md).
//
// The workflow is ACTIVE. The script prints the status before and after; if Brevo changes it,
// it says so plainly rather than trying to re-activate anything itself.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const f of [".env.vercel", ".env"]) {
  try {
    for (const line of readFileSync(join(__dirname, "..", f), "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}
const KEY = process.env.BREVO_API_KEY;
if (!KEY) { console.error("BREVO_API_KEY not found."); process.exit(1); }
const APPLY = process.argv.includes("--apply");
const WORKFLOW_ID = 1;
const H = { "api-key": KEY, accept: "application/json", "content-type": "application/json" };
const api = async (method, path, body) => {
  const res = await fetch(`https://api.brevo.com/v3${path}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json; try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { raw: text }; }
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${json.message || text}`);
  return json;
};

const cfg = JSON.parse(readFileSync(join(__dirname, "automation-config.json"), "utf8")).workflows.find((w) => w.key === "wf1_free_preview");
const tplList = await api("GET", "/smtp/templates?limit=500");
const originalId = {};
for (const t of tplList.templates) if (!originalId[t.name] || t.id < originalId[t.name]) originalId[t.name] = t.id;

const current = await api("GET", `/automation/workflows/${WORKFLOW_ID}`);
const def = current.definition || current;
const version = current.version || def.version;
const describe = (steps) => steps.map((s) => s.type === "time_delay" ? `wait ${(s.wait || s.time_delay || {}).duration}` : (s.message ? `${s.message.template_name} (#${s.message.template_id})` : `${s.type} #${s.send_email && s.send_email.template_id}`)).join(" > ");

const steps = [];
cfg.steps.filter((s) => !s.templateKey.endsWith(".confirm")).forEach((s, i) => {
  const delay = i === 0 ? "P1D" : s.delayAfter; // the removed confirm step had no delay before Day 1
  if (delay) steps.push({ id: `wait${i}`, type: "time_delay", next: null, time_delay: { duration: delay } });
  const id = originalId[s.templateKey];
  if (!id) throw new Error(`template ${s.templateKey} not found`);
  steps.push({ id: `send${i}`, type: "send_email", next: null, send_email: { template_id: id } });
});
for (let i = 0; i < steps.length - 1; i++) steps[i].next = steps[i + 1].id;

console.log(`Workflow #${WORKFLOW_ID} "${def.name}" — status: ${def.status}`);
console.log(`Current: ${describe(def.steps)}`);
console.log(`New:     ${steps.map((s) => s.type === "time_delay" ? `wait ${s.time_delay.duration}` : `template #${s.send_email.template_id}`).join(" > ")}`);
if (!APPLY) { console.log("\nDry run — nothing changed. Re-run with --apply."); process.exit(0); }

const result = await api("PUT", `/automation/workflows/${WORKFLOW_ID}`, {
  version, name: def.name, triggers: def.triggers.map((t) => ({ type: t.type, lists: t.lists })), steps, reentry: def.triggers[0].reentry,
  // Exit when booked (booking sync adds to Consultation Leads) or won (Existing Customers).
  exit_conditions: [{ type: "added_to_lists", lists: [{ id: 10, name: "Consultation Leads" }, { id: 19, name: "Existing Customers" }] }],
});
const after = await api("GET", `/automation/workflows/${WORKFLOW_ID}`);
const afterDef = after.definition || after;
console.log(`\nApplied. Now: ${describe(afterDef.steps)}`);
console.log(`Status before: ${def.status}, after: ${afterDef.status}${afterDef.status !== def.status ? "  <-- CHANGED: re-activate it in Brevo's UI" : ""}`);
if (result.warnings && result.warnings.length) console.log("Warnings:", JSON.stringify(result.warnings));
