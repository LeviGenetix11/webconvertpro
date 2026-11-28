#!/usr/bin/env node
// Assembles each lead-magnet body fragment (content/lead-magnets/fragments/*.html) with the
// shared brand stylesheet, then renders it to a finished PDF in src/assets/downloads/.
// Run after editing any fragment: node scripts/build-lead-magnets.mjs
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const fragDir = path.join(ROOT, "content/lead-magnets/fragments");
const sharedStyle = readFileSync(path.join(ROOT, "content/lead-magnets/_shared-style.html"), "utf8");
const outDir = path.join(ROOT, "src/assets/downloads");
mkdirSync(outDir, { recursive: true });

const docs = [
  { title: "Google Business Profile Optimization Checklist", frag: "gbp-checklist.html", out: "google-business-profile-checklist.pdf" },
  { title: "Contractor Website Essentials Checklist", frag: "website-essentials-checklist.html", out: "contractor-website-essentials-checklist.pdf" },
  { title: "Website Revenue Opportunity Report", frag: "revenue-opportunity-report.html", out: "website-revenue-opportunity-report.pdf" },
  { title: "Digital Marketing Budget Planner for Contractors", frag: "budget-planner.html", out: "digital-marketing-budget-planner.pdf" },
  { title: "The 30-Day Contractor Marketing Action Plan", frag: "30-day-action-plan.html", out: "30-day-contractor-marketing-plan.pdf" },
  { title: "Complete Digital Growth Assessment (Sample)", frag: "digital-growth-assessment-sample.html", out: "digital-growth-assessment-sample.pdf" },
];

const browser = await chromium.launch();

for (const doc of docs) {
  const body = readFileSync(path.join(fragDir, doc.frag), "utf8");
  const html = `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><title>${doc.title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
${sharedStyle}
</head><body>
${body}
</body></html>`;

  const assembledPath = path.join(fragDir, doc.frag.replace(".html", ".assembled.html"));
  writeFileSync(assembledPath, html);

  const page = await browser.newPage();
  await page.goto(pathToFileURL(assembledPath).href, { waitUntil: "networkidle" });
  const outPath = path.join(outDir, doc.out);
  await page.pdf({ path: outPath, format: "Letter", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  await page.close();
  unlinkSync(assembledPath); // intermediate file only, not meant to be kept around
  console.log("wrote", outPath);
}

await browser.close();
console.log("all done");
