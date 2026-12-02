# Phase 9 — VSL campaign audit

## What exists
- `/preview/` is a complete, functional landing page: headline, subheadline, VSL player partial
  (`partials/vsl-player.njk`), free-preview offer, lead capture form (wired to `/api/submit-lead`,
  segmented into the VSL Campaign Leads list in Brevo), FAQ, founder-credibility copy, privacy
  reassurance, mobile-responsive layout. Tested in the main suite (30/30 passing, including a
  dedicated VSL-page check).
- The player gracefully shows a placeholder (no fabricated thumbnail) when no video is configured —
  confirmed by its own automated test.

## What doesn't exist
- **No actual video file.** `vsl.videoUrl`/`vsl.thumbnail`/`vsl.captionsUrl` are all empty in
  `src/preview/index.njk`'s front matter. No script, voiceover, or video asset has ever been
  produced for this campaign — that's real production work (writing, filming or screen-recording,
  editing, voiceover), not something generated in this session.
- No advertisements, ad creative, or creative briefs exist anywhere in the repo.

## To actually finish this phase
1. Write/approve a VSL script (a content task, following `references/voice.md` same as any other
   page copy — can be done here once you want to start).
2. Produce the video itself (outside this environment's capabilities).
3. Host it somewhere with a direct HTTPS URL, set `videoUrl`/`thumbnail`/`captionsUrl` in
   `src/preview/index.njk`'s front matter.
4. Everything else (lead capture, segmentation, tracking) is already wired and will work the
   moment a real video URL is added — no further code change needed.
