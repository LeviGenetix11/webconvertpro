#!/usr/bin/env node
// Renders the full Contractor's Digital Growth Playbook (content/lead-magnets/contractor-growth-playbook.html,
// a complete standalone document, not a fragment) to the real, servable PDF.
// Run after editing the playbook: node scripts/build-growth-playbook.mjs
import { chromium } from "playwright";
import path from "node:path";
import { pathToFileURL } from "node:url";

const srcPath = path.resolve("content/lead-magnets/contractor-growth-playbook.html");
const outPath = path.resolve("src/assets/downloads/contractor-growth-playbook.pdf");

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(srcPath).href, { waitUntil: "networkidle" });
await page.pdf({
  path: outPath,
  format: "Letter",
  printBackground: true,
  margin: { top: "0", bottom: "0", left: "0", right: "0" },
});
await browser.close();
console.log("wrote", outPath);
