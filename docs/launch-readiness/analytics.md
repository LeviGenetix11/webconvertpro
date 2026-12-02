# Phase 10 — Analytics & conversion tracking

## Code status: ready, inert
`src/_includes/layouts/base.njk` and `src/assets/js/main.js` already implement GA4, Meta Pixel,
TikTok Pixel, and Google Ads conversion firing — all gated behind real IDs in `src/_data/site.json`
(`analyticsId`, `metaPixelId`, `tiktokPixelId`, `googleAdsId`, `googleAdsConversionLabel`). Every
one of these is currently an empty string, confirmed by direct read on 2026-12-02 — nothing is
tracking right now, by design (no fabricated IDs).

## Event taxonomy already implemented (see `docs/analytics-setup.md`)
`cta_click`, `form_start`, `form_submit`, `form_error`, `preview_requested`, `audit_requested`,
`resource_download`, `marketing_consent_given`, `appointment_booked`, `vsl_start`/`vsl_progress`,
`portfolio_interaction`, `calculator_completed` — deduplicated via `trackOnce()`, no PII ever sent
to any analytics platform (confirmed by a dedicated automated test).

## What's actually missing
Real account IDs, full stop:
- Google Analytics 4 Measurement ID
- Google Search Console (not wired into the codebase at all — a verification meta tag or DNS
  record is needed, plus a Search Console property; low-effort once you have access)
- Google Ads Conversion ID + label
- Meta Pixel ID
- TikTok Pixel ID

Consultation bookings and VSL engagement already fire real events (`appointment_booked`,
`vsl_start`/`vsl_progress`) the moment `site.calendarUrl`/a real video exist — no additional wiring
needed beyond what's already built.

## Next step
Provide real IDs for whichever platforms you actually use; each one is a one-line change in
`src/_data/site.json` plus a rebuild — no further code work required per `docs/analytics-setup.md`.
