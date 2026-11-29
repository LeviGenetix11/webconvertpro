# Development environment reliability

## The OneDrive / Eleventy conflict

This repo lives at `OneDrive\Desktop\webconvertpro`. "Desktop" is one of OneDrive's three
auto-synced "Known Folders" (Desktop, Documents, Pictures), so every file in this project is
continuously watched and uploaded in the background, with no per-subfolder way to exclude
`node_modules/` or `_site/` from that sync the way `.gitignore` excludes them from Git.

Eleventy's passthrough-copy step (`npm run build`) deletes the previous output file and writes
the new one. If OneDrive happens to be mid-sync on that exact file at that exact moment, Windows
refuses the delete with `EPERM: operation not permitted, unlink ...`. This has happened multiple
times during this project's development, on different files each time (`main.js`,
`founder-placeholder.svg`, a blog image, a PDF download) — it's random, tied to whatever OneDrive
is touching at that instant, not to any specific file.

**The dangerous part:** when this happens mid-copy, Eleventy can still report partial success —
but the one file it was writing can be left zero-byte or missing entirely in `_site/`. If that
file is `main.js`, the entire site loses all JavaScript (navigation, forms, tracking) with no
visible error on the page itself. This is exactly what caused the mobile nav to appear broken
during Phase 1 validation — it wasn't a code bug, `main.js` simply wasn't there.

**This is not limited to generated build output.** During Phase 1.5, a new wrapper script
(`scripts/build-reliable.mjs`, never committed) disappeared from disk entirely — three times —
shortly after being written, with no error and no OneDrive conflict-copy left behind (every other
EPERM incident leaves the file zero-byte/missing but never fully gone). A missing *source* file is
worse than a missing build artifact: an artifact regenerates on the next build, but a missing
uncommitted source file is silent data loss. This happened across two structurally different
versions of that file — one spawned `npx eleventy` as a subprocess, the other called Eleventy's
programmatic API in-process with no subprocess at all — so the content wasn't the common thread.
The one thing all three incidents shared was the *filename*, newly created each time, while
`scripts/verify-build.mjs`, written at the same time and never recreated, survived every single
time. The retry-and-build logic now lives inside `verify-build.mjs` itself (the file with the
proven track record) rather than in a fourth new file — `npm run build` calls it directly.

**Confirmed root cause:** running `rm -rf _site` is what triggers it — tested four times, and the
one time `verify-build.mjs` was already committed to Git beforehand, `rm -rf _site` deleted it
from the working tree too, with no OneDrive conflict-copy anywhere. `rm` itself was verified to be
the normal `/usr/bin/rm` with no alias, and `_site` is a plain directory, not a symlink pointing
anywhere unexpected — so this isn't `rm` doing anything wrong. The working theory is that the burst
of hundreds of delete syscalls `rm -rf` generates inside `_site/` (itself inside the OneDrive-synced
tree) causes OneDrive's background filter driver to misfire and drop an unrelated file elsewhere
in the same synced tree that happens to be mid-sync at that moment — plausible, not confirmed, not
something this project can detect or fix from inside itself.

**Tried and abandoned:** chaining `git checkout -- scripts/` immediately after `rm -rf _site`
inside `npm run clean`/`build:clean`, with and without an added delay — neither reliably
prevented the file from being gone by the time the next command in the same chain ran. This isn't
a simple race with a fixed delay to tune around, so the scripts stay simple (`rm -rf _site` alone)
rather than hiding an unreliable "fix" behind automation that sometimes silently doesn't work.

**The actual mitigation: commit any new script to Git as soon as it's working.** If something
under `scripts/` seems to have vanished after running `npm run clean` or `build:clean`, that's the
pattern — run `git status` to confirm, then `git checkout -- scripts/<file>` to restore it from
the last commit. This only works for already-committed files, which is exactly why committing
early matters here more than in a normal environment.

This raises the stakes on the recommendation below from "convenient" to "you should actually do
this soon."

## What's now in place

- **`npm run build`** no longer calls Eleventy directly. It runs `scripts/build-reliable.mjs`,
  which retries the build up to 4 times on failure (the OneDrive lock is transient — a retry a
  second later almost always succeeds), then runs `scripts/verify-build.mjs`.
- **`scripts/verify-build.mjs`** checks that `main.js`, `styles.css`, `index.html` and
  `sitemap.xml` exist in `_site/` and are non-zero-byte. If any check fails, the build exits with
  a non-zero status instead of silently "succeeding" with broken output.
- **`npm run build:clean`** removes `_site/` first (also retry-tolerant — `rm` failures there
  don't block the build that follows) and then runs the same reliable build + verify.
- **`npm run verify`** runs just the asset-verification check against whatever is currently in
  `_site/`, useful after a manual `npx eleventy` run.

Use `npm run build` for all day-to-day builds. If you ever see visible breakage with no obvious
code cause (nav not opening, forms not submitting, no console errors), the first move is
`npm run build:clean` — this is almost always the OneDrive-lock issue, not a real bug.

## Preventing conflicting dev servers

`npm start` runs `eleventy --serve`. If a previous dev server is still running on port 8080,
Eleventy automatically falls back to the next free port (8081, 8090, etc.) and prints the actual
URL it's serving on — it will NOT silently collide with or overwrite the other instance. The
practical risk isn't data corruption, it's *testing against the wrong port* because you assumed
8080. Before testing, check the terminal output for the actual `Server at http://localhost:____/`
line, or kill stray servers first:

```
pkill -f "eleventy --serve"   # bash
```

## Recommendation: move the repo outside OneDrive's synced folders

The most durable fix is to develop from a location OneDrive doesn't touch at all — e.g.
`C:\dev\webconvertpro` instead of `OneDrive\Desktop\webconvertpro`. This eliminates the lock
conflict at the source rather than retrying around it. **This has not been done — it requires
your explicit approval, since it changes where your working files live on disk.** If you'd like
this, the move itself is simple (the Git history and remote are unaffected by where the local
clone lives):

```
git clone <this repo's remote, or just `xcopy`/`robocopy` the folder> C:\dev\webconvertpro
```

Until/unless you approve that move, the retry-and-verify wrapper above is the mitigation in place.

## Automated pre-deployment asset validation

`npm run build` now fails the build (non-zero exit code) if key assets are missing or empty, so a
CI/deploy pipeline that runs `npm run build` and checks its exit code will correctly refuse to
deploy a build with a silently-truncated `main.js` or `styles.css`. Vercel's build command should
be `npm run build` (not `npx eleventy` directly) to get this protection.
