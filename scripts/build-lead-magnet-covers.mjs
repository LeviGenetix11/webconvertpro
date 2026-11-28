#!/usr/bin/env node
// Screenshots each lead magnet's cover page (the .cover div) as a JPG thumbnail, for use on
// /resources/ cards and social sharing. Run after build-lead-magnets.mjs produces fresh fragments,
// or any time a cover's copy changes: node scripts/build-lead-magnet-covers.mjs
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const fragDir = path.join(ROOT, "content/lead-magnets/fragments");
const sharedStyle = readFileSync(path.join(ROOT, "content/lead-magnets/_shared-style.html"), "utf8");
const outDir = path.join(ROOT, "src/assets/img/lead-magnets");
mkdirSync(outDir, { recursive: true });

const docs = [
  { frag: "gbp-checklist.html", out: "gbp-checklist-cover.jpg" },
  { frag: "website-essentials-checklist.html", out: "website-essentials-checklist-cover.jpg" },
  { frag: "revenue-opportunity-report.html", out: "revenue-opportunity-report-cover.jpg" },
  { frag: "budget-planner.html", out: "budget-planner-cover.jpg" },
  { frag: "30-day-action-plan.html", out: "30-day-action-plan-cover.jpg" },
  { frag: "digital-growth-assessment-sample.html", out: "digital-growth-assessment-cover.jpg" },
];

const browser = await chromium.launch();
for (const d of docs) {
  const body = readFileSync(path.join(fragDir, d.frag), "utf8");
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
${sharedStyle}
</head><body>${body}</body></html>`;
  const tmpPath = path.join(fragDir, d.frag.replace(".html", ".cover-tmp.html"));
  writeFileSync(tmpPath, html);

  const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
  await page.goto(pathToFileURL(tmpPath).href, { waitUntil: "networkidle" });
  const cover = await page.$(".cover");
  await cover.screenshot({ path: path.join(outDir, d.out), type: "jpeg", quality: 90 });
  await page.close();
  unlinkSync(tmpPath);
  console.log("wrote", d.out);
}
await browser.close();
console.log("done");
