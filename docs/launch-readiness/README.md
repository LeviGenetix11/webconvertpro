# WebConvertPro launch readiness — master checklist

Persistent, in-repo tracker so progress survives between Claude Code sessions (per the 18-phase
infrastructure program this is tracking). Last updated 2026-12-02. Each phase links to its own file
in this directory with full detail; this page is the summary.

## Status legend
✅ Completed and verified · 🟡 Completed but unverified / partial · ⛔ Blocked (API/permissions) · 📋 Requires manual action · ⏸️ Not started (needs your input first)

| Phase | Status | Summary |
|---|---|---|
| 1 — Infrastructure audit | ✅ | See [infrastructure.md](infrastructure.md). |
| 2 — DNS & domain authentication | 📋 | Records obtained and verified safe to apply; **not yet applied** — needs your action in Namecheap. See [dns-configuration.md](dns-configuration.md). |
| 3 — Namecheap Private Email + Brevo Conversations | ⛔📋 | No API exists for either integration point (confirmed live). Manual setup only. See [email-and-conversations.md](email-and-conversations.md). |
| 4 — Email signatures | ✅ | 4 versions + branded template footer, live on all 33 templates. See `../../email-signatures/`. |
| 5 — Brevo CRM completion | 🟡 | Attributes/lists done; qualified-lead deal creation live; pipeline stages still default names (API can't rename them — confirmed, manual only). See [brevo-crm.md](brevo-crm.md). |
| 6 — Email automation workflows | ⛔ | 33 templates done (with verified unsubscribe tag + branded footer); 8 workflows blocked by a persistent `503` on Brevo's own brand-new workflow-creation endpoint (6+ retries across two sessions). See [email-automation.md](email-automation.md). |
| 7 — Compliance & testing | 🟡 | Unsubscribe tag verified live; all template links verified live; consent-gating logic unit-tested. Full send/mobile-render testing blocked until workflows can be created. See [email-automation.md](email-automation.md). |
| 8 — Google Calendar / booking | ✅ | Real OAuth integration built, verified live with an actual test booking: auto-detects Appointment Schedule bookings, creates/updates the Brevo contact, marks consultation status. Runs daily via Vercel Cron. See [google-calendar.md](google-calendar.md). |
| 9 — VSL campaign | 🟡 | Page/offer/CTA/FAQ structure live; **no actual video asset has ever been produced** — this needs real video/voiceover work outside what I can generate. See [vsl-campaign.md](vsl-campaign.md). |
| 10 — Analytics & tracking | ⛔ | Code is ready (GA4/Meta/TikTok/Google Ads all wired, no-op until configured); all tracking IDs are genuinely empty — needs your real account IDs. See [analytics.md](analytics.md). |
| 11 — Notion HQ | ⏸️ | No Notion connector exists in this session. Waiting on you to connect one. |
| 12 — Google Drive | ⏸️ | The Google OAuth client/token from Phase 8 already has reusable infrastructure in place, but the Drive API scope wasn't requested and no Drive-specific work has started. Lower lift than Phase 8 was, now that the OAuth groundwork exists. |
| 13 — Make.com automations | 🟡 | API token connected and verified (account "Levi WCP", team found). Audited directly: **0 scenarios exist**; 2 orphaned, unused resources found from an earlier design (a mailhook and an HTTP webhook, left alone per your choice). Nothing built yet — every listed use case (appointment automation, Drive folders, Notion projects, social publishing) depends on a connector from #11/#12/#14 that doesn't exist yet. |
| 14 — Social media scheduler | ⏸️ | No social-platform API connectors exist in this session; also depends on the Notion HQ in #11. |
| 15 — Cost optimization | ✅ | See [monthly-costs.md](monthly-costs.md) — effectively $0/month at current usage on every service in play. |
| 16 — End-to-end testing | 🟡 | The reachable segment (form → Brevo contact/list/deal) tested live twice (local + Vercel preview + production) with disposable test contacts. Steps 10–17 of the full customer journey depend on #8/#11/#12, not yet reachable. |
| 17 — Documentation | ✅ | This directory. |
| 18 — Launch readiness | 🟡 | See "Can WebConvertPro launch today?" below. |

## Can WebConvertPro launch today?

| Capability | Ready? |
|---|---|
| Capture leads | ✅ Yes — live in production, verified end-to-end |
| Deliver confirmation emails | ⛔ No — templates exist but can't send until the automation workflow blocker clears (Brevo-side `503`) or you send manually |
| Nurture consenting prospects | ⛔ No — same blocker |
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
1. Retry `node brevo-setup/setup.mjs --apply --only=workflows` periodically until Brevo's `503` clears — nothing else in email automation can proceed until it does.
2. Apply the DNS records in [dns-configuration.md](dns-configuration.md) — email deliverability for the 33 templates is currently unauthenticated.
3. Rename pipeline stages manually (5 minutes in Brevo's UI) — see [brevo-crm.md](brevo-crm.md).
4. Decide on real tracking IDs (GA4/Meta/TikTok/Google Ads) — everything downstream of Phase 10 needs this.

## Optional / lower priority
- VSL video production (Phase 9) — a real content project, not a code task.
- Notion/Drive/Make/social scheduler (Phases 11–14) — connect the relevant service via claude.ai connector settings when you're ready, then tell me.
