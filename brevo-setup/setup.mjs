#!/usr/bin/env node
// Idempotent Brevo CRM provisioning script.
//
// Usage:
//   node brevo-setup/setup.mjs                 Dry run (default) — prints a plan, writes nothing.
//   node brevo-setup/setup.mjs --apply          Actually creates what's missing. Safe to re-run —
//                                               existing resources (matched by name) are skipped.
//   node brevo-setup/setup.mjs --apply --only=attributes,lists
//                                               Limit to specific stages: attributes, lists,
//                                               templates, workflows, pipeline (pipeline is
//                                               always read-only — see pipeline-config.json).
//   node brevo-setup/setup.mjs --report=out.json
//                                               Also write the full report to this path (always
//                                               written to brevo-setup/last-run-report.json too).
//
// Never deletes or overwrites an existing resource. Never sends a real email, activates a
// workflow, or changes account-level settings (domain auth, IP allowlisting) — those stay manual.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function loadEnvFile(path) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}
loadEnvFile(join(root, ".env.vercel"));
loadEnvFile(join(root, ".env"));

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const ONLY = (args.find((a) => a.startsWith("--only="))?.split("=")[1] || "").split(",").filter(Boolean);
const REPORT_PATH = args.find((a) => a.startsWith("--report="))?.split("=")[1];
const stageEnabled = (name) => ONLY.length === 0 || ONLY.includes(name);

const KEY = process.env.BREVO_API_KEY;
if (!KEY) {
  console.error("BREVO_API_KEY not found (checked .env.vercel, .env, and the real environment). Aborting.");
  process.exit(1);
}

function readJson(name) {
  return JSON.parse(readFileSync(join(__dirname, name), "utf8"));
}

const report = { mode: APPLY ? "apply" : "dry-run", startedAt: new Date().toISOString(), attributes: [], lists: [], pipeline: [], templates: [], workflows: [], errors: [] };

async function brevo(method, path, body) {
  const res = await fetch(`https://api.brevo.com/v3${path}`, {
    method,
    headers: { "api-key": KEY, accept: "application/json", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { raw: text }; }
  if (!res.ok) {
    const err = new Error(`${method} ${path} -> HTTP ${res.status}: ${json.message || text}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

function logLine(prefix, msg) { console.log(`[${prefix}] ${msg}`); }

// ---------- Attributes ----------
async function provisionAttributes() {
  if (!stageEnabled("attributes")) return;
  console.log("\n== Contact attributes ==");
  const config = readJson("contact-attributes.json");
  const existing = await brevo("GET", "/contacts/attributes");
  const existingNames = new Set((existing.attributes || []).map((a) => a.name));

  for (const attr of config.attributes) {
    if (existingNames.has(attr.name)) {
      logLine("skip", `${attr.name} already exists`);
      report.attributes.push({ name: attr.name, action: "skipped", reason: "already exists" });
      continue;
    }
    if (!APPLY) {
      logLine("would-create", attr.name);
      report.attributes.push({ name: attr.name, action: "would-create" });
      continue;
    }
    try {
      await brevo("POST", `/contacts/attributes/${attr.category}/${attr.name}`, { type: attr.type });
      logLine("created", attr.name);
      report.attributes.push({ name: attr.name, action: "created" });
    } catch (e) {
      logLine("error", `${attr.name}: ${e.message}`);
      report.attributes.push({ name: attr.name, action: "error", error: e.message });
      report.errors.push(`attribute ${attr.name}: ${e.message}`);
    }
  }
}

// ---------- Lists ----------
async function ensureFolder(folderName) {
  const existing = await brevo("GET", "/contacts/folders?limit=50");
  const found = (existing.folders || []).find((f) => f.name === folderName);
  if (found) return found.id;
  if (!APPLY) return null;
  const created = await brevo("POST", "/contacts/folders", { name: folderName });
  return created.id;
}

async function provisionLists() {
  if (!stageEnabled("lists")) return;
  console.log("\n== Contact lists ==");
  const config = readJson("contact-lists.json");
  const folderId = await ensureFolder(config.folderName);
  if (folderId === null && APPLY) {
    report.errors.push("Could not create or find folder " + config.folderName);
    return;
  }
  const existingLists = await brevo("GET", "/contacts/lists?limit=50");
  const existingNames = new Set((existingLists.lists || []).map((l) => l.name));

  for (const list of config.lists) {
    if (existingNames.has(list.name)) {
      logLine("skip", `${list.name} already exists`);
      report.lists.push({ name: list.name, action: "skipped", reason: "already exists" });
      continue;
    }
    if (!APPLY) {
      logLine("would-create", list.name);
      report.lists.push({ name: list.name, action: "would-create" });
      continue;
    }
    try {
      await brevo("POST", "/contacts/lists", { name: list.name, folderId });
      logLine("created", list.name);
      report.lists.push({ name: list.name, action: "created" });
    } catch (e) {
      logLine("error", `${list.name}: ${e.message}`);
      report.lists.push({ name: list.name, action: "error", error: e.message });
      report.errors.push(`list ${list.name}: ${e.message}`);
    }
  }
}

// ---------- Pipeline (read-only — see pipeline-config.json) ----------
async function reportPipeline() {
  if (!stageEnabled("pipeline")) return;
  console.log("\n== Deal pipeline (read-only: Brevo's API cannot create/rename/add/remove stages) ==");
  const config = readJson("pipeline-config.json");
  const pipelines = await brevo("GET", "/crm/pipeline/details/all");
  const pipeline = pipelines[0];
  if (!pipeline) { report.pipeline.push({ action: "error", error: "no pipeline found" }); return; }
  const existingNames = pipeline.stages.map((s) => s.name);
  const matched = config.desiredStages.filter((n) => existingNames.includes(n));
  const missing = config.desiredStages.filter((n) => !existingNames.includes(n));
  console.log(`Pipeline "${pipeline.pipeline_name}" currently has: ${existingNames.join(", ")}`);
  report.pipeline.push({ pipelineId: pipeline.pipeline, currentStages: existingNames, desiredStages: config.desiredStages, matched, missing });
  if (missing.length) {
    console.log("\nManual step required in Brevo's UI (Deals -> pipeline settings):");
    for (const [oldName, newName] of Object.entries(config.manualRenameSuggestion)) {
      if (existingNames.includes(oldName)) console.log(`  rename "${oldName}" -> "${newName}"`);
    }
    for (const addName of config.manualAddSuggestion) console.log(`  add new stage "${addName}"`);
  } else {
    console.log("All desired stage names already present.");
  }
}

// ---------- Email templates ----------
// Name -> id, preferring the LOWEST id per name. When a workflow is built in Brevo's editor (or via
// the API), Brevo copies each chosen template into a new, workflow-owned template with the SAME
// name and a higher id (confirmed 2026-12-02: ids 36–41 copy 1–6). Those copies can't be edited
// via /smtp/templates/{id} (404), so the original (lowest id) is always the one we want.
async function existingTemplateIds() {
  const existing = await brevo("GET", "/smtp/templates?limit=500");
  const byName = new Map();
  for (const t of existing.templates || []) {
    if (!byName.has(t.name) || t.id < byName.get(t.name)) byName.set(t.name, t.id);
  }
  return byName;
}

async function provisionTemplates() {
  if (!stageEnabled("templates")) return {};
  console.log("\n== Email templates ==");
  const { wrapHtml, wrapTransactionalHtml, ctaButton } = await import("./email-wrapper.mjs");
  const config = readJson("email-templates.json");
  const crmConfig = readJson("crm-config.json");
  const existingByName = await existingTemplateIds();
  const idMap = {};

  // Transactional templates (sent by api/submit-lead.js, not by a workflow). Created ACTIVE.
  for (const [key, email] of Object.entries(config.transactional || {})) {
    if (key.startsWith("_")) continue;
    const templateName = `txn.${key}`;
    if (existingByName.has(templateName)) {
      logLine("skip", `${templateName} already exists (id ${existingByName.get(templateName)})`);
      report.templates.push({ name: templateName, action: "skipped", reason: "already exists" });
      idMap[templateName] = existingByName.get(templateName);
      continue;
    }
    if (!APPLY) { logLine("would-create", templateName); report.templates.push({ name: templateName, action: "would-create" }); continue; }
    try {
      const created = await brevo("POST", "/smtp/templates", {
        templateName, subject: email.subject,
        sender: { name: crmConfig.senderName, email: crmConfig.senderEmail },
        htmlContent: wrapTransactionalHtml(email.bodyHtml.map((p) => `<p>${p}</p>`).join("\n") + (email.cta ? ctaButton(email.cta.label, email.cta.href) : ""), { preheader: email.preheader }),
        isActive: true,
      });
      logLine("created", `${templateName} (id ${created.id}) — add its id to LEAD_EMAIL_TEMPLATES in lib/lead-emails.js`);
      report.templates.push({ name: templateName, action: "created", id: created.id });
      idMap[templateName] = created.id;
    } catch (e) {
      logLine("error", `${templateName}: ${e.message}`);
      report.templates.push({ name: templateName, action: "error", error: e.message });
      report.errors.push(`template ${templateName}: ${e.message}`);
    }
  }

  for (const [wfKey, wf] of Object.entries(config.workflows)) {
    for (const email of wf.emails) {
      const templateName = `${wfKey}.${email.key}`;
      const bodyHtml = email.bodyHtml.map((p) => `<p>${p}</p>`).join("\n") + ctaButton(email.cta.label, email.cta.href);
      if (existingByName.has(templateName)) {
        logLine("skip", `${templateName} already exists`);
        report.templates.push({ name: templateName, action: "skipped", reason: "already exists" });
        idMap[templateName] = existingByName.get(templateName);
        continue;
      }
      if (!APPLY) {
        logLine("would-create", templateName);
        report.templates.push({ name: templateName, action: "would-create" });
        continue;
      }
      try {
        const created = await brevo("POST", "/smtp/templates", {
          templateName,
          subject: email.subject,
          sender: { name: crmConfig.senderName, email: crmConfig.senderEmail },
          htmlContent: wrapHtml(bodyHtml, { preheader: email.preheader }),
          isActive: false,
        });
        logLine("created", `${templateName} (id ${created.id})`);
        report.templates.push({ name: templateName, action: "created", id: created.id });
        idMap[templateName] = created.id;
      } catch (e) {
        logLine("error", `${templateName}: ${e.message}`);
        report.templates.push({ name: templateName, action: "error", error: e.message });
        report.errors.push(`template ${templateName}: ${e.message}`);
      }
    }
  }
  return idMap;
}

// ---------- Automation workflows ----------
async function provisionWorkflows(templateIdMap) {
  if (!stageEnabled("workflows")) return;
  console.log("\n== Automation workflows (created as DRAFTS — never activated by this script) ==");
  // Always independently resolve existing template ids too, so `--only=workflows` works even when
  // the templates stage didn't run in this same invocation (idempotent re-run, not just same-run).
  templateIdMap = { ...Object.fromEntries(await existingTemplateIds()), ...templateIdMap };
  const config = readJson("automation-config.json");
  const listsConfig = readJson("contact-lists.json");
  const configuredListNames = new Set(listsConfig.lists.map((l) => l.name));
  const lists = await brevo("GET", "/contacts/lists?limit=50");
  const listByName = new Map((lists.lists || []).map((l) => [l.name, l.id]));
  // Duplicate guard: a workflow counts as existing if ANY workflow (any status) has the same
  // normalized name OR is triggered by the same list. Name alone isn't enough — the Free Website
  // Preview workflow was built by hand as "WCP — Free Website Preview Nurture #1", which a plain
  // name match missed (a 2026-12-02 re-run would have duplicated it). Every configured workflow has
  // its own trigger list, so a list match is a reliable signal. If the details can't be read, abort
  // the stage rather than risk creating duplicates.
  const normName = (n) => String(n || "").toLowerCase().replace(/^wcp\s*[—–-]\s*/, "").replace(/\s*#\d+\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
  const existingWorkflows = await brevo("GET", "/automation/workflows?limit=50");
  const existingSummaries = existingWorkflows.workflows || existingWorkflows.items || [];
  const existing = [];
  for (const w of existingSummaries) {
    let triggerListIds = [];
    try {
      const full = await brevo("GET", `/automation/workflows/${w.id}`);
      const def = full.definition || full;
      triggerListIds = (def.triggers || []).flatMap((t) => (t.lists || []).map((l) => l.id));
    } catch (e) {
      logLine("error", `could not read workflow ${w.id} (${w.name}) — aborting workflows stage to avoid duplicates`);
      report.errors.push(`workflow ${w.id} unreadable: ${e.message}`);
      return;
    }
    existing.push({ id: w.id, name: w.name, norm: normName(w.name), triggerListIds });
  }

  for (const wf of config.workflows) {
    const wantListId = listByName.get(wf.triggerListName);
    const match = existing.find((e) => e.norm === normName(wf.name) || (wantListId && e.triggerListIds.includes(wantListId)));
    if (match) {
      logLine("skip", `${wf.name} already exists as #${match.id} "${match.name}"`);
      report.workflows.push({ name: wf.name, action: "skipped", reason: `already exists as #${match.id}` });
      continue;
    }
    const listId = wantListId;
    if (!listId && !configuredListNames.has(wf.triggerListName)) {
      logLine("error", `${wf.name}: trigger list "${wf.triggerListName}" isn't in contact-lists.json at all — fix the config`);
      report.workflows.push({ name: wf.name, action: "error", error: `list ${wf.triggerListName} not configured anywhere` });
      report.errors.push(`workflow ${wf.name}: list ${wf.triggerListName} not configured anywhere`);
      continue;
    }
    if (!listId) {
      // Expected in a dry run, or in --apply when run with --only=workflows before lists exist —
      // the lists stage (which runs before this one in a normal full --apply) would create it.
      logLine(APPLY ? "error" : "would-create", `${wf.name} (trigger list "${wf.triggerListName}" will exist once the lists stage runs first)`);
      report.workflows.push({ name: wf.name, action: APPLY ? "error" : "would-create", note: `depends on list ${wf.triggerListName} existing first` });
      if (APPLY) report.errors.push(`workflow ${wf.name}: list ${wf.triggerListName} still doesn't exist — run without --only, or run the lists stage first`);
      continue;
    }
    if (!APPLY) {
      logLine("would-create", `${wf.name} (trigger: ${wf.triggerListName}, ${wf.steps.length} emails, consent required: ${wf.requiresMarketingConsent})`);
      report.workflows.push({ name: wf.name, action: "would-create" });
      continue;
    }

    // Build the step chain: optional time_delay before each send_email except the first.
    const steps = [];
    let prevId = null;
    wf.steps.forEach((s, i) => {
      const emailStepId = `send${i}`;
      if (s.delayAfter) {
        const delayId = `wait${i}`;
        steps.push({ id: delayId, type: "time_delay", next: emailStepId, time_delay: { duration: s.delayAfter } });
      }
      const templateId = templateIdMap[s.templateKey];
      if (!templateId) throw new Error(`no template id resolved for ${s.templateKey} — run the templates stage first`);
      steps.push({ id: emailStepId, type: "send_email", next: null, send_email: { template_id: templateId } });
    });
    // wire `next` pointers: each non-last step points at the next step's id (delay or send).
    for (let i = 0; i < steps.length - 1; i++) steps[i].next = steps[i + 1].id;

    try {
      const created = await brevo("POST", "/automation/workflows", {
        name: wf.name,
        triggers: [{ type: "added_to_lists", lists: [{ id: listId, name: wf.triggerListName }] }],
        steps,
        reentry: wf.reentry,
      });
      logLine("created", `${wf.name} (id ${created.id}, status ${created.status})`);
      report.workflows.push({ name: wf.name, action: "created", id: created.id, status: created.status, warnings: created.warnings });
    } catch (e) {
      logLine("error", `${wf.name}: ${e.message}`);
      report.workflows.push({ name: wf.name, action: "error", error: e.message });
      report.errors.push(`workflow ${wf.name}: ${e.message}`);
    }
  }
}

async function main() {
  console.log(`Brevo CRM provisioning — mode: ${APPLY ? "APPLY (will create missing resources)" : "DRY RUN (no writes)"}`);
  if (ONLY.length) console.log(`Limited to stages: ${ONLY.join(", ")}`);

  await provisionAttributes();
  await provisionLists();
  await reportPipeline();
  const templateIdMap = await provisionTemplates();
  await provisionWorkflows(templateIdMap);

  report.finishedAt = new Date().toISOString();
  const defaultReportPath = join(__dirname, "last-run-report.json");
  writeFileSync(defaultReportPath, JSON.stringify(report, null, 2));
  if (REPORT_PATH) writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));

  console.log(`\n${"=".repeat(50)}`);
  console.log(`Report written to ${defaultReportPath}`);
  if (report.errors.length) {
    console.log(`\n${report.errors.length} error(s):`);
    report.errors.forEach((e) => console.log(" - " + e));
    process.exitCode = 1;
  } else {
    console.log("No errors.");
  }
  if (!APPLY) console.log("\nThis was a dry run — nothing was created. Re-run with --apply to actually provision these resources.");
}

main().catch((e) => {
  console.error("Fatal error:", e.message);
  process.exit(1);
});
