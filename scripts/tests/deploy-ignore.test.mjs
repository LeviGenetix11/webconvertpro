// Guards against .vercelignore rules silently dropping website source from the production upload.
// It happened twice: unanchored "*.png" removed site images, and unanchored "locations/" removed
// src/locations/, which 404'd /locations/ in production. Local builds can't catch this.
import { readFileSync, readdirSync, statSync } from "node:fs";

const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = `${d}/${f}`; statSync(p).isDirectory() ? walk(p) : files.push(p); } })("src");
for (const d of ["api", "lib"]) for (const f of readdirSync(d)) files.push(`${d}/${f}`);

const special = new Set([".", "+", "^", "$", "{", "}", "(", ")", "|", "[", "]"]);
const BACKSLASH = String.fromCharCode(92);
function toRegex(rule) {
  const anchored = rule.startsWith("/") || rule.replace(/[/]$/, "").includes("/");
  const dirOnly = rule.endsWith("/");
  const body = rule.replace(/^[/]/, "").replace(/[/]$/, "").split(BACKSLASH).join("");
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "*" && body[i + 1] === "*") { out += ".*"; i++; }
    else if (c === "*") out += "[^/]*";
    else out += special.has(c) ? BACKSLASH + c : c;
  }
  return new RegExp((anchored ? "^" : "(^|/)") + out + (dirOnly ? "/" : "(/|$)"));
}
const droppedBy = (ruleList) => {
  const compiled = ruleList.map((r) => [r, toRegex(r)]);
  return files.flatMap((f) => { const hit = compiled.find(([, re]) => re.test(f)); return hit ? [`${f}  (rule: ${hit[0]})`] : []; });
};

const rules = readFileSync(".vercelignore", "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("!"));
let failed = 0;
const check = (name, ok, detail) => { console.log(`  ${ok ? "✓" : "✗"} ${name}${ok ? "" : "\n    " + detail}`); if (!ok) failed++; };

const dropped = droppedBy(rules);
check(`no website or function source is excluded from the Vercel upload (${files.length} files checked)`, dropped.length === 0, dropped.slice(0, 10).join("\n    "));
check("control: the old unanchored 'locations/' rule is detected", droppedBy(["locations/"]).some((d) => d.startsWith("src/locations/")), "matcher failed to detect it");
check("control: the old unanchored '*.png' rule is detected", droppedBy(["*.png"]).some((d) => d.startsWith("src/assets/")), "matcher failed to detect it");

console.log(`\n${3 - failed}/3 deploy-ignore checks passed.`);
if (failed) process.exit(1);
