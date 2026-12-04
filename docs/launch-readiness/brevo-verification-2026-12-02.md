# Brevo verification report — 2026-12-02

✅ done and verified · ⚠️ works, but with a caveat · ❌ gap found · 📋 manual (see `BREVO-MANUAL-ACTIONS.md`)

| # | Item | Result |
|---|---|---|
| 1 | First-name fallback | ✅ Templates 1–33 and `brevo-setup/email-templates.json` use `{{ contact.FIRSTNAME \| default : "there" }}` (Brevo's documented `default` filter). All 27 new workflow copies inherited it. 📋 Live workflow copies 36–41 need a hand edit. |
| 2 | Test: Free Preview confirmation | ✅ Template 1 sent to levi@webconvertpro.com. Brevo log shows **delivered**. |
| 3 | Tests: Day 1 and consultation invite | ✅ Templates 2 and 5 **delivered**. |
| 4 | Sender name `Levi \| WebConvertPro` | ✅ Verified sender #1 renamed. Still active, same address, no re-verification needed. Templates 1–33 and all new workflow copies updated, plus `brevo-setup/crm-config.json`. 📋 Copies 36–41 still say "Web Convert Pro". |
| 5 | Domain / DKIM / DMARC / sender / reply-to | ✅ Brevo: `verified`, `authenticated`, `dkim1`/`dkim2`/`brevo_code`/`dmarc` all pass. SPF `include:spf.privateemail.com include:spf.brevo.com ~all` and DMARC `p=none` are live on public DNS. DKIM signs as webconvertpro.com, so DMARC passes on the From domain. Reply-to is Brevo's default, which is the sender address (levi@, delivered by Private Email MX). |
| 6 | Unsubscribe links | ✅ `{{ unsubscribe }}` is present in all 33 templates and all 27 new workflow copies, and was verified live in an earlier session. Click it in a test email to see it working. |
| 7 | Non-consent preview requests | ❌ **Get no email at all.** `api/submit-lead.js` only adds consenting leads to *Free Website Preview Leads (Opted In)*, which is the workflow trigger. Non-consenting leads go into the plain CRM list only. They correctly stay out of promotional workflows, but they get no service confirmation either. Proposed fix below; not applied because it changes the production integration. |
| 8 | Duplicate confirmations | ✅ None possible today. The backend sends no email (no `/smtp/email` call anywhere in `api/`), and only the workflow sends the confirmation. If #7's fix is applied, it must send **only when consent is false**, or consenting leads would get two. |
| 9 | Day 1 copy accuracy | ⚠️ The current copy assumes the draft isn't finished. A status branch isn't possible via the API (no if/else step), and nothing writes `PREVIEW_STATUS` today. Proposed copy below, which is accurate either way. Not applied, pending your approval of the wording. |
| 10 | Exit-condition attributes/events | ⚠️ All exist: `CONSULTATION_STATUS`, `LEAD_STATUS`, `PREVIEW_STATUS`, `CUSTOMER_STATUS` (text). Only the first two are written automatically (`api/check-bookings.js` sets `booked` / `Consultation Booked`, on a daily Vercel cron, so up to 24 h lag). `PREVIEW_STATUS` and `CUSTOMER_STATUS` are manual-only. No custom Brevo events are tracked. Exit rules can't be set via the API. 📋 |
| 11 | Workflow API retry | ✅ **Working again.** Created the 7 remaining workflows as **inactive** drafts (IDs 2–8), with correct step counts and no duplicates. The disposable probe was converted into General Inquiry Follow-up instead of being left behind. AI prompts were therefore not needed. One stray template copy (ID 42) can't be removed via the API. 📋 |
| 12 | Manual actions file | ✅ `BREVO-MANUAL-ACTIONS.md` created. |

Nothing was activated. The only active workflow is the one you built (#1).

## 7 — Proposed fix: confirmation for non-consenting leads
In `api/submit-lead.js`, after the contact upsert succeeds, when `marketing_consent` is false **and** the form has a confirmation template (hero → template 1, contact/calculators/site-plan → template 12, website_audit → template 15), call `POST /v3/smtp/email` with `templateId` and the lead's email. It would be non-blocking, like the existing Brevo calls, so a Brevo failure never breaks the form. Consenting leads keep getting it from the workflow only, so no duplicates. Templates 12 and 15 would need activating for transactional use.

## 9 — Proposed Day 1 copy (accurate whether or not the preview has gone out)
**Subject:** What goes into your homepage preview
**Preheader:** And how to tell us what you want on it.

> Hi {{ contact.FIRSTNAME | default : "there" }},
>
> A quick note on what goes into your preview: your business name, the trade you work in and the city you serve, written directly into the page copy. Not swapped into a generic template.
>
> If there's anything specific you want us to show, like a service you want featured or a competitor you'd like us to look at, reply to this email. If your draft is still in progress we'll work it in. If you've already seen it, tell us what you'd change.

Button unchanged: **See examples of our work** → `/services/`.

---

# Addendum: second pass, 2026-12-02 (decisions #7 and #9 approved)

## Architecture chosen: backend sends the one confirmation, workflows only nurture
`api/submit-lead.js` sends transactional template **70 (`txn.preview_confirm`)** via `POST /v3/smtp/email` for every preview request, with or without consent. The Free Website Preview workflow drops its confirm step (`brevo-setup/cutover-wf1.mjs`). This is more reliable than splitting by consent because:
- there is one sender, one dedup check and one place to test;
- it doesn't depend on workflow enrollment timing;
- the consent rule can't drift between two systems.

It's gated by `PREVIEW_CONFIRMATION_MODE` (`all` / `non_consent` / off). The default is **off**, so a production deploy changes nothing until the flag and the workflow cutover happen together.

Safeguards, all unit-tested:
- **Dedup:** `PREVIEW_CONFIRMATION_SENT` is marked on the contact *before* sending, and there's at most one confirmation per contact per 7 days. If the send fails, the mark is cleared. Confirmed live that writing `""` clears a text attribute.
- **Never fatal:** the contact is upserted first, so the lead is captured before any email step runs. Send failures, network errors and unreadable contacts all still return `{ok:true}`.
- **Consent:** non-consenting leads are never added to `(Opted In)` lists, so they never enter a workflow.
- **Status:** `PREVIEW_STATUS` is set to `requested` only when empty. It never overwrites `in_progress`/`delivered`.
- **Content:** template 70 has no promotional CTA, no social links and no unsubscribe link (`wrapTransactionalHtml`). It keeps sender ID, address and reply line, and uses `{{ params.FIRSTNAME | default : "there" }}`.

## Routing bug found and fixed (pre-existing)
Forms send a hidden `source`/`offer`, never `form_type`. Hyphenated values (`website-audit`, `missed-call-calculator`, `local-seo-audit`, …) never matched the underscore-keyed map. Six preview-offer forms (`home`, `services`, `starter`, `custom`, `locations`, `web-design-ajax`) weren't mapped at all. Their leads landed only in *All Website Leads*: no segment list, no workflow, no deal.

Fix: normalize (lowercase, `-` → `_`). All preview-offer forms, including `contact` and any `web-design-<city>`, now route to the Free Website Preview lists and create deals. Also mapped: `gbp`, `social`, `branding`, `digital_growth_assessment`. Behaviour change: contact-page leads move from *Website Design Leads* (General Inquiry) to *Free Website Preview Leads*.

## Verified results
| Check | Result |
|---|---|
| Unit tests `api-submit-lead` | 62/62 pass (35 new: routing, confirmation modes, dedup, failures, consent, status) |
| Unit tests `api-check-bookings` | 4/4 pass |
| `npm run build` | OK, 60 files, verify-build OK |
| Browser suite `npm test` (Playwright, local dev server) | 32/32 pass |
| Vercel **preview** live test (`webconvertpro-cl9fydh1y-reno-rise.vercel.app`, `PREVIEW_CONFIRMATION_MODE=all` set on that deployment only) | 2 identical non-consent hero submissions → `{ok:true}` ×2, **exactly 1** confirmation (template 70, tag `preview-confirmation`, **delivered**). Contact on lists 6 and 8 only (not 23), `PREVIEW_STATUS=requested`, 1 deal. Test contact and deal deleted afterwards. |
| Template 2 (Day 1) | New subject and copy live, HTML identical to repo source |
| `setup.mjs` duplicate guard | Dry run recognises all 8 workflows, including the hand-built #1 (matched by trigger list). Templates resolve to the lowest id per name, never a workflow copy. |
| All 8 workflows vs `automation-config.json` | Trigger list, email order, delays, consent gating and re-entry (off) all match. #1 active, #2–#8 inactive. |
| Template 42 | Not referenced by any workflow |
| `scripts/set-lead-status.mjs` | Read, write and invalid-value rejection tested on the owner's own contact (restored afterwards) |

## Booking status: can it be event-driven?
Yes. The current sync runs once a day because Vercel Hobby crons are limited to daily. Options:
1. **Google Calendar push notifications** (`events.watch`). Google POSTs to an HTTPS endpoint (e.g. `/api/calendar-webhook`) on any calendar change. The endpoint runs the same logic as `check-bookings.js`. Channels expire (about 1 week max), so the existing daily cron renews the channel and stays as a backstop. Brevo would be updated within seconds of a booking. Cost: one new endpoint, channel-token verification and renewal logic. **Recommended.**
2. **Vercel Pro**: crons can run hourly. No code change, but it's a paid plan.
3. Appointment Schedule has no native webhook, so polling or push are the only options.

Not built yet. It's a new endpoint, so it needs your go-ahead.

---

# Production go-live: 2026-12-02 (approved by owner)
1. Pushed `main` (also published two earlier commits: nav simplification, local SEO blog post). Production deploy Ready; home, blog post and `/api/submit-lead` checked.
2. `cutover-wf1.mjs --apply`: workflow #1 is now `wait P1D > Day 1 … Day 14` using fresh copies 71–75 (all active, all fixes), status still **active**. Its trigger list had 0 contacts, so nobody was mid-sequence. Brevo reported it removed 3 pre-existing exit conditions (ids 13–15, origin unknown, likely added in the UI). They were replaced with list-based exits.
3. Exit conditions set via the API (undocumented `exit_conditions`, schema at `/automation/catalog/exit_condition/schema`; trigger-type conditions only, so "added to list"). Steps, email copies and inactive status verified unchanged on #2–#8.
4. `PREVIEW_CONFIRMATION_MODE=all` added to Vercel production and redeployed (aliased to webconvertpro.com).
5. Production smoke test:
   - Lead A (no consent, submitted from hero then contact): 1 confirmation (tpl 70, delivered), lists 6 and 8 only.
   - Lead B (consent, `home` form): 1 confirmation, lists 6, 8 and 23 (enrolled in #1, first email due in 1 day).
   - Both test contacts and deals deleted, and list 23 is back to 0.

---

# Consent-withdrawal enforcement and exit hardening: 2026-12-03/04
- **Exit conditions:** #2–#8 now mirror the owner's #1 pattern (3 conditions, the Brevo maximum): stage-list addition, removal from own trigger list, `email_unsubscribed`. Steps and email copies were verified unchanged.
- **Unexpected activation:** #2–#8 were found `active` after this change. They were deactivated via `PUT /automation/workflows/{id}/status {"status":"inactive"}`. A repeat of the identical PUT on an inactive workflow left it inactive, so the PUT wasn't the cause. All trigger lists were empty and nothing was sent.
- **Webhook:** Brevo webhook 2719046 (marketing: unsubscribed, spam, contactUpdated, listAddition) → `api/brevo-webhook.js` (HMAC key in URL). Brevo sends these as `contact_updated` / `list_addition` (snake_case), and both spellings are handled. Blocklisted counts as withdrawn.
- **Backend:** `submit-lead.js` never writes `MARKETING_CONSENT=false` from an unticked box.
- **Live production tests** (3 consenting test leads on list 23, all deleted afterwards):
  - Consent set to false in Brevo → removed from 23 within 10 s.
  - Withdrawn contact re-added to 23 → removed within 10 s.
  - Signed `unsubscribed` event → withdrawn, reason `unsubscribed`.
  - `emailBlacklisted=true` (what a real unsubscribe sets) → withdrawn, reason `blocklisted`, removed from 23 within 10 s.
- **Consultation Leads #10:** written only by the booking sync (Appointment Schedule marker) and by `set-lead-status.mjs consultation booked`. No form maps to it.
- **Tests:** brevo-webhook 19/19, submit-lead 63/63, calendar 17/17, bookings 4/4, browser suite passing. One visual-audit failure occurred during a network outage, and a rerun was clean.
