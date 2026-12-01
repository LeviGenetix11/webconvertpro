# Lead management pipeline (architecture — Brevo account exists, automation not yet built)

**Update (2026-12-01):** Brevo is now the decided CRM, and every form except `branding-preview`
forwards straight to it via a Make.com webhook — see `MAKE-BREVO-SETUP.md` for the live
architecture. Nothing below runs automatically yet (the Make scenario and Brevo automations still
need building per that guide's checklist), but the days of "every submission is a Formspree email
with no CRM at all" are over — this document now describes the next layer to build on top of a
real, connected CRM, not a hypothetical future one.

This defines the 12 pipeline stages, the tags/criteria that move a lead between them, and the
automation triggers, so Brevo's own pipeline/automation features can be configured directly against
this rather than designed from scratch.

| # | Stage | Entry criteria | Tag | Automation trigger once live |
|---|---|---|---|---|
| 1 | New lead | Any form submission confirmed successful (`form_submit` event fired) | `source:<form_id>` | Notify you; log all standardized fields from `lead-data-schema.md` |
| 2 | Awaiting qualification | Default state for every new lead until reviewed | — | None yet — this is a manual review step, intentionally, so no fake lead is marked "qualified" |
| 3 | Qualified lead | You've confirmed: real business, in the GTA home-services trades, service area/trade match what WebConvertPro serves | `qualified` | None automatic — qualification is a judgment call, not a scorable field today |
| 4 | Preview requested | Lead came from `data-lead-form="hero"`, `"preview"`, or any of the bottom-form instances (`conversionEventFor()` → `preview_requested`) | `preview_requested` | Could auto-create a task "Build preview for X" |
| 5 | Preview in production | You've started building the free homepage draft | `preview:in_progress` | Manual — set when you start, no code signal exists for "started building" |
| 6 | Preview completed | Draft homepage is done | `preview:done` | Manual |
| 7 | Preview delivered | Lead has seen it (on the 15-minute call, per the existing process copy) | `preview:delivered` | Could trigger a scheduled nurture sequence if they don't book a follow-up within N days |
| 8 | Consultation booked | Lead clicked through to `site.calendarUrl` and booked | `consult_booked` | The `appointment_booked` tracking event (wired in Phase 1.5, see `docs/analytics-setup.md`) fires the moment they click a calendar link — this is the one stage transition that already has a real, working signal today, once a calendar URL is configured |
| 9 | Proposal sent | You've sent written pricing/scope | `proposal_sent` | Manual |
| 10 | Closed won | Signed/paid | `closed_won` | None — billing isn't automated anywhere in this system |
| 11 | Closed lost | Declined, went elsewhere, unresponsive after N follow-ups | `closed_lost` | Could trigger a "long-term nurture" re-entry after e.g. 90 days |
| 12 | Long-term nurture | Not ready now, but a real qualified prospect | `nurture` | Automated drip sequence (Brevo/HubSpot automation) — the `marketing_consent_given` tracking event marks who has actually opted in to receive this, so nurture only ever reaches leads who checked the box |

## Qualification criteria (stage 2 → 3)

A lead is "qualified" when all of:
- It's a real business (not a test submission, not a competitor, not spam that slipped past the
  honeypot).
- It's a home-services/home-improvement trade WebConvertPro actually serves (see the industries
  list on the homepage).
- It's in or near the GTA service area.
- It's not an existing client submitting a different form by mistake.

This stays a manual judgment call. Nothing in the current stack attempts automatic lead scoring —
doing that honestly would require real outcome data (which leads convert) that doesn't exist yet,
and a fabricated scoring model would violate the project's proof rule just as much as a fake
testimonial would.

## What's already wired vs. what needs the CRM to exist first

**Already wired today**, independent of any CRM:
- Every field in `lead-data-schema.md` is captured consistently.
- The `appointment_booked` event (stage 8 trigger) fires correctly the moment `site.calendarUrl`
  is configured — no further code change needed for that specific trigger.
- `marketing_consent_given` correctly distinguishes who opted in to nurture (stage 12 gate).

**Needs a CRM connected first** (see `crm-evaluation.md` for how): everything else in the
"Automation trigger" column — these are configuration inside the chosen CRM/automation tool, not
something this static site can do on its own.
