# WebConvertPro launch readiness — master checklist

Persistent, in-repo tracker so progress survives between Claude Code sessions (per the 18-phase
infrastructure program this is tracking). Last updated 2026-12-02. Each phase links to its own file
in this directory with full detail; this page is the summary.

## Status legend
✅ Completed and verified · 🟡 Completed but unverified / partial · ⛔ Blocked (API/permissions) · 📋 Requires manual action · ⏸️ Not started (needs your input first)

| Phase | Status | Summary |
|---|---|---|
| 1 — Infrastructure audit | ✅ | See [infrastructure.md](infrastructure.md). Connector readiness for the Make.com automation program (Notion, Google Drive/Sheets/Search Console/Analytics/GBP/Places, PageSpeed, social platforms, OpenAI/Claude) audited 2026-12-02 — see [connector-readiness.md](connector-readiness.md). |
| 2 — DNS & domain authentication | ✅ | SPF (Private Email + Brevo), Brevo code, 2× DKIM and DMARC applied 2026-12-02; Brevo reports `verified` + `authenticated`. See [dns-configuration.md](dns-configuration.md). |
| 3 — Namecheap Private Email + Brevo Conversations | ⛔📋 | No API exists for either integration point (confirmed live). Manual setup only. See [email-and-conversations.md](email-and-conversations.md). |
| 4 — Email signatures | ✅ | 4 versions + branded template footer, live on all 33 templates. See `../../email-signatures/`. |
| 5 — Brevo CRM completion | 🟡 | Attributes/lists done; qualified-lead deal creation live; pipeline stages still default names (API can't rename them — confirmed, manual only). See [brevo-crm.md](brevo-crm.md). |
| 6 — Email automation workflows | 🟡 | All 8 exist, verified, with exit conditions. #1 Free Website Preview live (rebuilt 2026-12-02, no confirm step). #2–#8 inactive until you activate them. Transactional preview confirmation (template 70) **live in production** 2026-12-02. See [../../BREVO-MANUAL-ACTIONS.md](../../BREVO-MANUAL-ACTIONS.md). |
| 7 — Compliance & testing | 🟡 | Unsubscribe tag verified live; all template links verified live; consent-gating logic unit-tested. Full send/mobile-render testing blocked until workflows can be created. See [email-automation.md](email-automation.md). |
| 8 — Google Calendar / booking | ✅ | **Instant since 2026-12-02:** Google Calendar push notifications → `api/calendar-webhook.js` (channel renewed daily by the cron, which stays as a backstop). Real OAuth integration built, verified live with an actual test booking: auto-detects Appointment Schedule bookings, creates/updates the Brevo contact, marks consultation status. Runs daily via Vercel Cron. See [google-calendar.md](google-calendar.md). |
| 9 — VSL campaign | 🟡 | Page/offer/CTA/FAQ structure live; **no actual video asset has ever been produced** — this needs real video/voiceover work outside what I can generate. See [vsl-campaign.md](vsl-campaign.md). |
| 10 — Analytics & tracking | ⛔ | Code is ready (GA4/Meta/TikTok/Google Ads all wired, no-op until configured); all tracking IDs are genuinely empty — needs your real account IDs. See [analytics.md](analytics.md). |
| 11 — Notion HQ | ⏸️ | Zero blockers to connect — self-serve internal integration, minutes not days. See [connector-readiness.md](connector-readiness.md#notion--zero-blockers). Waiting on you to create the integration token. |
| 12 — Google Drive | 🟡 | **Connected 2026-12-02** — "Levi's Google Drive connection" and a Google Sheets connection both now live in Make.com, verified via Make's API. Not yet usable for scenario-building: see Phase 13 note on the module-schema blocker. |
| 13 — Make.com automations | 🟡 | API token connected and verified (account "Levi WCP", team found). Audited directly: **0 real scenarios exist** (one empty placeholder scenario from connection setup). **New blocker found 2026-12-02:** Make's API has no endpoint to introspect a built-in app's module schema (`/apps/<app>`, `/apps/<app>/modules` etc. all 404) — I can create/edit scenarios via the API, but only after a human places the needed module on a canvas in Make's UI at least once so I can read its exact schema via `GET /scenarios/{id}/blueprint`. This applies to every new module type needed across all 23 planned scenarios, not just one. Attempted this for Drive's "Create a Folder" module on 2026-12-02 — placed twice, neither save reached Make's backend (`lastEdit` timestamp never changed) — root cause not yet found, waiting on the user to retry. See [connector-readiness.md](connector-readiness.md) for the full per-service breakdown and recommended build order. |
| 14 — Social media scheduler | ⛔ | Every platform (Facebook, Instagram, LinkedIn, TikTok) requires an external app review/business verification process (days to weeks, not guaranteed) before publishing is possible — not a missing connector, a genuine external gate. See [connector-readiness.md](connector-readiness.md) for exact requirements per platform. |
| 15 — Cost optimization | ✅ | See [monthly-costs.md](monthly-costs.md) — effectively $0/month at current usage on every service in play. |
| 16 — End-to-end testing | 🟡 | The reachable segment (form → Brevo contact/list/deal) tested live twice (local + Vercel preview + production) with disposable test contacts. Steps 10–17 of the full customer journey depend on #8/#11/#12, not yet reachable. |
| 17 — Documentation | ✅ | This directory. |
| 18 — Launch readiness | 🟡 | See "Can WebConvertPro launch today?" below. |

## Can WebConvertPro launch today?

| Capability | Ready? |
|---|---|
| Capture leads | ✅ Yes — live in production, verified end-to-end |
| Deliver confirmation emails | ✅ Yes: every preview request gets exactly one transactional confirmation, with or without consent (verified in production 2026-12-02) |
| Nurture consenting prospects | 🟡 Free Website Preview: live. Other 7 workflows built, inactive until you add exit conditions and activate |
| Book consultations | ✅ Yes — real Google Calendar booking page, and bookings now auto-update the Brevo contact (verified with a real test booking) |
| Manage sales opportunities | 🟡 Partial — deals now auto-create for qualified leads; pipeline stages still show Brevo's default names until renamed manually |
| Deliver website previews | 📋 Manual — same as always, this was never meant to be automated |
| Onboard customers | ⏸️ Not started — depends on Notion/Drive (#11/#12) |
| Track campaign performance | ⛔ No — tracking code is ready but every ID (GA4, Meta, TikTok, Google Ads) is empty |
| Launch its VSL campaign | 🟡 Partial — page is live and functional; no actual video exists yet |

**Bottom line**: the core lead-capture → CRM pipeline is genuinely live and production-verified.
Everything downstream of "a lead exists in Brevo" (nurture emails, consultation-to-close tracking,
customer onboarding, reporting) is either blocked by Brevo's own temporary API outage, waiting on
real assets only you can supply (video, tracking IDs), or waiting on connector access (Notion,
Google, Make, social) this session doesn't have yet.

## Critical path items (not optional improvements)
1. ~~Retry the workflow API~~: ✅ recovered 2026-12-02, all 8 workflows exist. Do **not** re-run `setup.mjs --only=workflows`, because it would duplicate the hand-built Free Preview workflow (different name).
2. ~~Apply the DNS records in [dns-configuration.md](dns-configuration.md)~~ — ✅ done 2026-12-02, Brevo domain authenticated.
3. Rename pipeline stages manually (5 minutes in Brevo's UI) — see [brevo-crm.md](brevo-crm.md).
4. Decide on real tracking IDs (GA4/Meta/TikTok/Google Ads) — everything downstream of Phase 10 needs this.

## Optional / lower priority
- VSL video production (Phase 9) — a real content project, not a code task.
- Notion/Drive/Make/social scheduler (Phases 11–14) — connect the relevant service via claude.ai connector settings when you're ready, then tell me.
