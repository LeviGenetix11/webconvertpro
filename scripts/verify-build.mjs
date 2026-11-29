// Builds the site (retrying on the OneDrive-lock EPERM failure — see docs/dev-environment.md),
// then fails loudly if key production assets are missing or zero-byte. `npm run build` calls
// this directly.
//
// Why the retry exists at all: this repo lives under OneDrive's "Desktop" Known Folder backup,
// which actively syncs files in the background. Eleventy's passthrough-copy step deletes-then-
// writes each asset, and OneDrive occasionally holds a lock on the target file at that exact
// moment, throwing EPERM mid-copy. The build can still exit 0 in that case, but the file it was
// writing (often src/assets/js/main.js) is left empty or missing — a silent failure with no
// visible error on the page. See docs/dev-environment.md for the full writeup, including why this
// file's own history is part of that writeup.
import { statSync, existsSync } from "node:fs";
import Eleventy from "@11ty/eleventy";
import { spawnSync } from "node:child_process";

const MAX_ATTEMPTS = 4;
const mustExist = [
  "_site/assets/js/main.js",
  "_site/assets/css/styles.css",
  "_site/index.html",
  "_site/sitemap.xml",
];

async function build() {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await new Eleventy("src", "_site", { quietMode: false }).write();
      return;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_ATTEMPTS) {
        console.warn(`[build] Attempt ${attempt}/${MAX_ATTEMPTS} failed (${String(err.message || err).split("\n")[0]}) — likely a OneDrive file lock. Retrying...`);
      }
    }
  }
  console.error(`[build] Failed ${MAX_ATTEMPTS} times in a row. This usually means something other than a transient OneDrive lock:`);
  console.error(lastError);
  process.exit(1);
}

function verify(fatal) {
  let failed = false;
  for (const path of mustExist) {
    if (!existsSync(path)) {
      console.error(`[verify-build] MISSING: ${path}`);
      failed = true;
      continue;
    }
    if (statSync(path).size === 0) {
      console.error(`[verify-build] ZERO-BYTE (likely an interrupted OneDrive-locked copy): ${path}`);
      failed = true;
    }
  }
  if (failed && fatal) {
    console.error("\n[verify-build] Build output failed verification. Try: npm run build:clean");
    process.exit(1);
  }
  if (!failed) console.log(`[verify-build] OK — ${mustExist.length} key assets present and non-empty.`);
  return !failed;
}

// --verify-only skips the build and just checks whatever is currently in _site/ (used by
// `npm run verify` to check output from a manual `npx eleventy` run).
if (process.argv.includes("--verify-only")) {
  verify(true);
} else {
  // Eleventy can swallow a OneDrive-lock copy error internally and still resolve write()
  // successfully (seen in practice — no exception reaches the catch in build() above), so the
  // retry has to wrap verify() too, not just the build call itself.
  let ok = false;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await build();
    ok = verify(false);
    if (ok) break;
    if (attempt < MAX_ATTEMPTS) console.warn(`[verify-build] Verification failed after attempt ${attempt}/${MAX_ATTEMPTS} — rebuilding...`);
  }
  if (!ok) verify(true); // print the final failure and exit(1)
}
