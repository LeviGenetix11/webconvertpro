// Re-sync tool: regenerates every template's htmlContent from email-wrapper.mjs's CURRENT wrapper
// and PUTs it to Brevo. Originally written to fix the unsubscribe-tag placeholder (2026-12-02);
// also used to push the branded logo/social footer out to all 33 templates the same day. Re-run
// this any time email-wrapper.mjs changes — safe to re-run, just overwrites htmlContent each time.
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

const KEY = process.env.BREVO_API_KEY;
const { wrapHtml, ctaButton } = await import("./email-wrapper.mjs");
const config = JSON.parse(readFileSync("brevo-setup/email-templates.json", "utf8"));

async function brevo(method, path, body) {
  const res = await fetch(`https://api.brevo.com/v3${path}`, {
    method, headers: { "api-key": KEY, accept: "application/json", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

const existing = await brevo("GET", "/smtp/templates?limit=500");
// Lowest id per name: workflow-owned copies share the source template's name with a higher id and
// can't be edited via the API (404), so the original is always the one to update.
const idByName = new Map();
for (const t of existing.templates || []) if (!idByName.has(t.name) || t.id < idByName.get(t.name)) idByName.set(t.name, t.id);

let updated = 0, skipped = 0;
for (const [wfKey, wf] of Object.entries(config.workflows)) {
  for (const email of wf.emails) {
    const templateName = `${wfKey}.${email.key}`;
    const id = idByName.get(templateName);
    if (!id) { console.log(`[skip] ${templateName} — not found in Brevo`); skipped++; continue; }
    const bodyHtml = email.bodyHtml.map((p) => `<p>${p}</p>`).join("\n") + ctaButton(email.cta.label, email.cta.href);
    await brevo("PUT", `/smtp/templates/${id}`, { htmlContent: wrapHtml(bodyHtml, { preheader: email.preheader }) });
    console.log(`[updated] ${templateName} (id ${id})`);
    updated++;
  }
}
console.log(`\n${updated} updated, ${skipped} skipped.`);
