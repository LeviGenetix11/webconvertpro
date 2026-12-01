# Phase 7 — customer acquisition automation (architecture, audited)

This is the capstone of the lead-pipeline work started in Phase 1.5 (`lead-data-schema.md`,
`crm-evaluation.md`, `lead-pipeline.md`). Those three documents already cover the schema, the CRM
choice, and the 12-stage pipeline. This document does two things those didn't:

1. **Audits** every live lead-capture form against that schema, to confirm the architecture is
   actually consistent in the code — not just on paper.
2. **Prepares** the remaining pieces (nurture sequence design, an interim manual tracking method,
   unsubscribe handling, and a conversion-analytics recipe) so that connecting a real CRM/ESP
   later is pure configuration, not new code.

Nothing in this document creates a paid account, hardcodes a credential, or fabricates data. Where
something genuinely can't exist without a real CRM/ESP, that's stated plainly rather than faked.

## 1. Source/offer tag registry (audited against the live code, 2026-11-29)

Every one of the 12 lead-capture forms was checked for: `data-lead-form` id (drives tracking),
a `source` or `offer` hidden field (drives CRM tagging per `lead-data-schema.md`), and the
`lead-attribution-fields.njk` partial (UTM/first-touch/timestamp). All 12 use the shared partial
correctly. One inconsistency was found and fixed — see "Bug found and fixed" below.

| Form (`data-lead-form`) | Page | Tag field → value | Resource |
|---|---|---|---|
| `hero` | `/` (hero) | `source=hero` | Free website preview (hero) |
| `preview` | `/preview/` | `source=preview` | Free website preview (VSL page) — **was `service=free-preview`, fixed** |
| `website_audit` | `/free-website-audit/` | `offer=website-audit` | Free website audit |
| `local_seo_audit` | `/local-seo-audit/` | `offer=local-seo-audit` | Local SEO / GBP audit |
| `competitor_analysis` | `/resources/competitor-analysis/` | `offer=competitor-analysis` | Competitor analysis report |
| `growth_assessment` | `/digital-growth-assessment/` | `offer=digital-growth-assessment` | Digital growth assessment |
| `directory_scan` | `/directory-scan/` | `offer=directory-scan` | Directory/citation scan |
| `branding_preview` | `/branding-preview/` | `offer=branding-preview` | Branding preview |
| `growth_playbook` | `/resources/contractor-growth-playbook/` | `offer=growth-playbook` | Growth playbook download |
| `calculator` | `/tools/website-opportunity-calculator/` | `offer=calculator` | Website opportunity calculator summary |
| `missed_call_calculator` | `/tools/missed-call-calculator/` | `offer=missed-call-calculator` | Missed call calculator summary |
| site-plan (`lead-form.njk`) | bottom of most pages | `source={{formSource}}` (varies per page) + `service` (Starter/Growth/Growth Partner) | Package inquiry — the only form where `service` legitimately means "package tier," not "resource" |

**Bug found and fixed:** the `/preview/` form used `<input type="hidden" name="service" value="free-preview">`
instead of `source`/`offer`. That collided with the *other*, legitimate meaning of `service` on the
bottom `lead-form.njk` (Starter/Growth/Growth Partner package selection) — the same field name
meaning two different things depending on which form submitted it, which would have broken any
future CRM field mapping built against `lead-data-schema.md`. Fixed by changing it to
`name="source" value="preview"`, matching every other form's convention. Verified this doesn't
depend on anything else: `main.js`'s tracking logic keys off `data-lead-form` (unchanged), not this
field, and the only other place `free-preview` appears in the codebase is as a UTM *campaign name*
example in `content/ads/utm-guide.md`, which is unrelated.

## 2. Interim manual tracking (usable today, before any CRM exists)

Per `crm-evaluation.md`, Formspree's free tier has no webhook support, so no CRM can receive leads
automatically yet. Until a Formspree upgrade + Brevo signup happen, the pipeline in
`lead-pipeline.md` has to be run manually from the Formspree dashboard/email. A plain spreadsheet
(Google Sheets, Excel, anything) with these exact column headers lets you do that without losing
any schema field, and converts to an exact Brevo/CRM import later with zero remapping:

```
date_submitted | source_or_offer | business | contact_name | email | phone | trade | city |
website | landing_page | utm_source | utm_medium | utm_campaign | first_touch_source |
marketing_consent | stage | qualified_y_n | notes
```

The `stage` column should use the exact tag strings from `lead-pipeline.md`'s Tag column
(`qualified`, `preview_requested`, `preview:in_progress`, etc.) — so when a CRM is eventually
connected, "stage" becomes a straight find-and-replace into that CRM's pipeline-stage field, not a
re-interpretation.

## 3. Nurture sequence design (ready to configure in Brevo, not running anywhere yet)

This is the content/logic of the automation `lead-pipeline.md` stage 12 describes, written out so
it can be pasted into Brevo's automation builder in minutes once that account exists — not invented
copy, just a trigger/wait/action sequence:

| Step | Trigger | Wait | Action |
|---|---|---|---|
| 1 | `marketing_consent_given` tag applied (i.e., checkbox was checked) | Immediate | Add to "nurture" list only — never anyone who didn't check the box |
| 2 | On list entry | 3 days | Send the one email you already have approved copy for (none exists yet — flagged, not written here, since fabricating nurture email copy without `voice.md`/`stats.md` review would risk the proof rule) |
| 3 | No reply/click | 7 more days | Second touch, same caveat |
| 4 | No reply/click | 20 more days (day 30 total) | Move to `closed_lost` → re-enters stage 12 after 90 days per `lead-pipeline.md` row 11 |
| Exit condition | `appointment_booked` fires, or explicit unsubscribe | — | Remove from the automation immediately |

**Not built here:** the actual nurture email copy. That needs the same `references/voice.md` +
`references/cta.md` treatment as any other customer-facing copy, and is a content task for when
there's an ESP to send it from — listed as a next step, not fabricated in advance.

## 4. Unsubscribe management (requirement, not yet implemented — no ESP exists)

Canada's CASL requires every commercial electronic message to carry a working unsubscribe
mechanism honoured within 10 business days. This isn't optional once any nurture email goes out.
Brevo (and HubSpot, and Zoho's email add-on) handle the unsubscribe link and suppression list
automatically — this is a reason *not* to hand-rolled a custom email sender even if it seemed
simpler, since a hand-rolled sender would mean building CASL-compliant unsubscribe handling from
scratch. No action needed in this codebase; flagged here so it isn't forgotten when Brevo is set
up.

## 5. Lead conversion analytics (a recipe using events that already fire)

`docs/analytics-setup.md` lists the standardized event taxonomy but doesn't yet show how to turn
it into a funnel report. In GA4: Explore → Funnel exploration, steps in this exact order, works
today for any form already live and generating traffic:

1. `page_view` (any landing page)
2. `form_start` (any `form_id`)
3. `form_submit` (any `form_id`) — confirmed-success only, per the existing taxonomy
4. `appointment_booked` — fires once `site.calendarUrl` is configured

Breaking this down by the `form_id` parameter (which equals the `data-lead-form` value from
section 1's registry) answers "which resource actually produces booked consultations," which is
the thing that matters more than raw submission count. This requires no code change — every event
needed already fires; it's a GA4 configuration step for whenever a GA4 Measurement ID exists.

## 6. What's genuinely blocked, updated now that the Brevo account exists (2026-12-01)

Restating plainly, consistent with every phase's practice of not fabricating a signal that doesn't
exist:
- The Brevo account itself now exists, but **no contact has ever been added to it automatically** —
  tags above are the *design*, run manually today via the spreadsheet in section 2, or via the
  Zapier/Make path in `crm-evaluation.md`'s "Connecting it to the site" section, which hasn't been
  set up yet either.
- No nurture email has ever been sent from it.
- No lead has ever been auto-scored or auto-qualified — `lead-pipeline.md` already documents this
  as an intentional, permanent manual step, not a gap to close.
- Formspree's free-tier 50-submissions/month ceiling and lack of webhooks (per
  `crm-evaluation.md`) is still the actual blocker for a *direct* Formspree → Brevo connection —
  Zapier/Make (section "Connecting it to the site" in `crm-evaluation.md`) routes around that
  specific limit without needing a Formspree upgrade, and is the fastest real next step.
