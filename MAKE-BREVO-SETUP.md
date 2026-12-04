# Make.com + Brevo setup — the lead-capture migration off Formspree

**Updated 2026-12-01: Make.com is no longer in the request path.** The architecture below describes
the first migration (Formspree → Make → Brevo), kept for its still-accurate payload/field
documentation. What actually runs now is simpler — `api/submit-lead.js` calls Brevo's API directly:

```
Website form (fetch, JSON) → /api/submit-lead (Vercel serverless function)
                                     → Brevo API directly (contact + CRM lists)
                                           [Make.com webhook kept as an automatic rollback path —
                                            used only if BREVO_API_KEY is unset; see api/submit-lead.js]
```

Full details on the Brevo-direct provisioning (attributes, lists, email templates, automation
workflows) are in `brevo-setup/README.md` and the JSON configs alongside it — that's now the
primary reference for the CRM side. This file stays accurate for the serverless function's own
behavior (validation, security, the payload shape) and the historical Make.com scenario design,
useful if you ever want Make back in the loop (e.g. to add a step this function doesn't do, like
posting to Slack) without touching `api/submit-lead.js` again.

## What's already built (no further code needed)

- **`api/submit-lead.js`** — one Vercel serverless function, used by every form except
  `branding-preview` (see "Known exception" below). It validates the email, rejects disallowed
  origins, silently drops honeypot-caught spam, rate-limits and dedupes (best-effort, see its own
  comments), sanitizes every free-text field, normalizes every form's fields into one consistent
  shape, and sends it to Brevo's `/v3/contacts` endpoint directly (one automatic retry on a
  transient failure) with an 8-second timeout. Falls back to forwarding to `MAKE_WEBHOOK_URL`
  automatically if `BREVO_API_KEY` isn't set — a rollback that needs no redeploy.
- **Every form's markup** now posts to `/api/submit-lead` instead of Formspree directly — same
  visual design, same validation, same branded loading/success/error states in `main.js`, just a
  different endpoint and JSON instead of multipart under the hood.
- **Conversion tracking** — GA4, Meta Pixel, Google Ads, and now **TikTok Pixel** (new this
  migration — `site.tiktokPixelId`, see `docs/analytics-setup.md`) all still fire exactly where
  they did before, unaffected by the backend swap.
- **Unit tests**: `scripts/tests/api-submit-lead.test.mjs` (18 checks — honeypot, validation,
  origin check, rate limiting, dedup, field normalization, graceful failure when unconfigured).
  **Integration tests**: `scripts/tests/run-all.mjs` mocks `/api/submit-lead` the same way it used
  to mock Formspree — no real lead or email is ever sent by the test suite.

## ~~Known exception: `branding-preview` still uses Formspree~~ (resolved 2026-12-04)

Resolved by removing the upload rather than parsing multipart: the site's form script always
submitted JSON, so the logo file was silently dropped anyway (and Formspree's free plan doesn't
accept uploads). `branding-preview` now POSTs to `/api/submit-lead` like every other form; the
confirmation email asks the prospect to reply with their logo attached. History below.

`src/branding-preview/index.njk` is the one form with a file upload (`enctype="multipart/form-data"`).
`api/submit-lead.js` only accepts JSON bodies (deliberately — see "Why JSON, not multipart" below),
so this one form was left on its original Formspree integration (`site.formspreeId`) rather than
build a half-tested multipart path under time pressure. This is a known, temporary gap, not an
oversight: a future pass can add a small multipart parser (e.g. `formidable`) to a second endpoint,
or this form can simply stay on Formspree indefinitely if you're fine with that — either is a
reasonable call, flagged here so it isn't forgotten.

### Why JSON, not multipart, for every other form

The original plan considered forwarding whatever the browser's `FormData` sends. But `fetch(...,
{body: formData})` always encodes as `multipart/form-data`, which would have needed a multipart
parser (a new dependency) on the server for every form, not just the one with a real file upload.
Instead, `main.js` builds a plain JSON object from the form fields and sends that — Vercel parses
JSON bodies natively, so **zero new npm dependencies** were needed for 11 of the 12 forms.

## The standardized payload (what Make receives)

Every field below is always present in the JSON Make's webhook module receives (empty string /
`false` when not applicable to that particular form — nothing is ever `undefined`):

| Payload field | Type | Source | Notes |
|---|---|---|---|
| `submission_id` | string | generated client-side (`crypto.randomUUID()`) | use this for dedup/idempotency on the Brevo side too, if you ever process the webhook more than once |
| `form_type` | string | the form's `data-lead-form` id, via its `source`/`offer` hidden field | e.g. `hero`, `website_audit`, `growth_playbook` |
| `lead_source` | string | same value as `form_type` today | kept as a separate field per the schema design; currently identical to `form_type` for every form |
| `first_name` / `last_name` / `full_name` | string | split from the form's `name` field, when present | hero/calculator forms don't ask for a name — these are `""` there |
| `email` | string | always required | |
| `phone` | string | when the form asks for it | |
| `business_name` | string | the `business` field | |
| `industry` | string | the `trade` field | free text, not an enum (known limitation, same as before this migration) |
| `business_location` | string | `city` or `service_area`, whichever the form has | |
| `existing_website` | string | the `website` field | |
| `services_of_interest` | string | the `service` field — **only the bottom package-selector form** sends this (Starter/Growth/Growth Partner) | every other form's "service" is really "which resource," already captured in `form_type` |
| `project_description` / `budget` / `message` | string | **not currently collected by any form** | the schema supports them; no existing form has a free-text/budget field. Add one to a form's `.njk` only if you build something that needs it — the API layer will pick it up automatically, no server change required |
| `landing_page_url` | string | first page of the visit, from `sessionStorage` | |
| `submitted_at` | ISO 8601 string | set client-side at the moment of submit | |
| `utm_source` / `utm_medium` / `utm_campaign` / `utm_content` / `utm_term` | string | last-touch, from the URL that led to the form | |
| `referrer` | string | `document.referrer`, captured once per session | |
| `first_touch_source` | string | captured once per browser, persisted in `localStorage`, never overwritten | |
| `marketing_consent` | boolean | `true` only if the optional checkbox was ticked | **never required** — see `references/` and CASL section below |
| `consent_timestamp` | ISO 8601 string or `""` | only set when consent was given | |
| `consent_wording_version` | string or `""` | currently `"v1"` — bump the constant in `api/submit-lead.js` if the consent checkbox wording ever changes materially | |
| `site` | string | always `"webconvertpro.com"` | useful if this same Make scenario ever serves more than one site |

## 1. Confirm the Make.com webhook

You've already created a **Custom webhook** trigger module named "WCP Lead Capture Webhook" in
Make. Two things to double-check in Make's UI, since I built this from your pasted text rather
than reading your account directly:

1. Open that webhook module → **Copy address to clipboard**. Confirm it matches the value already
   in your local `.env` as `MAKE_WEBHOOK_URL` (not reproduced here — it's a secret, kept only in
   the gitignored `.env` file and, once you add it, in the Vercel dashboard). I built that value
   from your pasted text rather than reading your account directly, so double-check it against
   Make's own "copy address" for that module before trusting it.
2. Make sure the webhook's **data structure** is left generic/undetermined, or regenerated from a
   real test payload (Make can do this automatically from the first request it receives) — this
   lets every field above show up as a mappable item in later modules.

## 2. Build the scenario in Make

A minimal, working scenario is three modules:

1. **Custom webhook** (already created) — the trigger.
2. **Router** (optional but recommended) — one route per form type you want to treat differently
   (e.g., a route for `form_type = "website_audit"` vs. everything else), using a filter on
   `{{1.form_type}}`, the same pattern as the GBP-posting blueprint you shared earlier in this
   project (`BasicRouter` + per-route `filter.conditions`). If you don't need different handling
   per form yet, skip the router and go straight to step 3 — nothing requires it.
3. **Brevo → Create a Contact** — map fields per the table in step 3 below. In this module's own
   settings, there's an option to update an existing contact rather than fail when the email
   already exists — **turn that on** (Make's Brevo app doesn't have a true one-click "create or
   update," but this setting covers the common case). If you later see contacts failing to update
   on a field that's linked to an SMS/WhatsApp channel, that's a known Make/Brevo edge case
   documented in Make's community forum — a List Contacts → branch (create vs. update) module
   pair is the documented workaround if you hit it.

Optional additional modules, add as needed:

- **Brevo → Create a Deal**, if you want a CRM deal per lead rather than just a tagged contact.
  Map `business_name` as the deal name, `form_type` or `lead_source` as a custom deal attribute.
- **Email/Slack/Webhook module** for an internal "new lead" notification to yourself — simplest is
  Make's built-in **Email** app sending to your own address, with the key fields
  (`full_name`/`business_name`/`email`/`phone`/`form_type`) in the body.

## 3. Brevo field mapping

In the Brevo "Create a Contact" module, map the payload fields to contact attributes:

| Make webhook field | Brevo attribute | Notes |
|---|---|---|
| `email` | `EMAIL` | Brevo's own identity field — this is what prevents duplicate contacts |
| `first_name` | `FIRSTNAME` | standard Brevo attribute |
| `last_name` | `LASTNAME` | standard Brevo attribute |
| `phone` | `SMS` or a custom `PHONE` text attribute | `SMS` only if you plan to use Brevo's SMS features; otherwise a plain custom attribute is simpler |
| `business_name` | custom attribute `BUSINESS_NAME` | create this attribute in Brevo first (Contacts → Settings → Contact attributes) |
| `industry` | custom attribute `INDUSTRY` | |
| `business_location` | custom attribute `CITY` | |
| `existing_website` | custom attribute `WEBSITE` | |
| `form_type` / `lead_source` | custom attribute `LEAD_SOURCE` | this is what drives which list/pipeline-stage logic you build later |
| `submitted_at` | custom attribute `LAST_SUBMITTED_AT` (date/text) | |
| `utm_source` / `utm_campaign` | custom attributes, if you want campaign-level reporting inside Brevo | optional |
| `marketing_consent` | a Brevo **list membership**, not a contact attribute — see step 4 | |

Create each custom attribute once (Brevo → Contacts → Settings → Contact Attributes) before the
first time you try to map it in Make — Make's field mapper only offers attributes that already
exist in Brevo.

## 4. Contact lists

Create these lists in Brevo (Contacts → Lists), matching the original brief's segmentation:

- Free Website Preview Leads
- VSL Campaign Leads
- General Website Leads
- Website Audit Leads
- Local SEO Leads
- Branding Leads
- Consultation Requests
- Newsletter Subscribers
- Existing Customers

In the Make scenario, add the contact to the list matching its `form_type` (e.g. `form_type =
"website_audit"` → **Website Audit Leads**) via a **Brevo → Add Contact to List** module (or the
list-assignment field directly on the Create/Update Contact module, if your Brevo app version
supports it). **Only** add to **Newsletter Subscribers** — the list the 6-email automation below
should actually run against — when `marketing_consent` is `true`. Every other list is a plain
segment with no automation attached, so consent stays enforced at this step, not just on the form.

## 5. Email automation (Brevo Automation, not Make)

Build this directly in Brevo's own Automation workflow builder (Brevo → Automation → Create a
workflow → trigger: "Contact added to list" → **Newsletter Subscribers**):

| Step | Timing | Content |
|---|---|---|
| 1 | Immediately | Request confirmation — "we got your [preview/audit/report] request" |
| 2 | Day 1 | Personalized follow-up |
| 3 | Day 3 | Website transformation demonstration |
| 4 | Day 5 | Local SEO benefits |
| 5 | Day 7 | Consultation invitation |
| 6 | Day 14 | Final follow-up |

**The email copy itself is not written here.** Writing promotional/nurture email copy needs the
same `references/voice.md` + `references/cta.md` + `references/stats.md` treatment as any other
customer-facing text on this site, and doing that without reviewing those files would risk
inventing claims or a tone that doesn't match the brand — flagged as a separate content task, not
skipped by accident.

Keep the immediate **request confirmation** (step 1) as a transactional email if Brevo's plan
distinguishes transactional from marketing sends — it's confirming a request the person just made,
not a marketing message, so CASL doesn't require consent for it specifically (see `docs/analytics-setup.md`
"Consent" section) — but it should still only reach people who submitted a form, which the
automation trigger already guarantees.

## 6. Unsubscribe / CASL

Brevo adds and honours an unsubscribe link automatically on every campaign/automation email sent
through it — no extra setup needed for compliance on that front, which is one of the reasons Brevo
was chosen over a hand-rolled sender (see `content/crm/crm-evaluation.md`).

## 7. Environment variable — the one thing that needs setting in two places

- **Local** (`vercel dev` testing only): already in this repo's `.env` (gitignored, never
  committed) as `MAKE_WEBHOOK_URL`.
- **Production** (what the live site actually uses): Vercel dashboard → your project → **Settings
  → Environment Variables** → add `MAKE_WEBHOOK_URL` with the same value, scoped to at least
  **Production** and **Preview**. Vercel does **not** read this repo's `.env` file at request time
  — that file only helps local tooling (like `vercel dev`, if you use it) and build-time scripts
  (like the existing `PEXELS_API_KEY` usage). Skipping this step means the live function returns a
  graceful `500 not_configured` error instead of silently failing — it won't crash, but no leads
  will reach Make until this is set.

## 8. Testing before you trust it

1. **Local, no real network**: `npm test` already runs `scripts/tests/api-submit-lead.test.mjs`
   (mocks the Make webhook with a disposable local HTTP server) and the Playwright suite (mocks
   `/api/submit-lead` entirely) — confirms the code logic without ever touching your real webhook.
2. **Real end-to-end, once**: after setting the Vercel env var and deploying, submit one real test
   form (clearly mark it, e.g. business name "TEST — delete me") on the live site, then check: (a)
   Make's scenario history shows the run and its data, (b) a contact appears in Brevo with the
   right fields and list membership, (c) your internal notification (if built) arrived. Delete the
   test contact from Brevo afterward.
3. Only after that real test succeeds should you consider this fully live — don't rely on the
   automated suite alone for the parts that depend on your actual Make/Brevo configuration, since
   those are configured outside this codebase and the test suite can't see into them.

## 9. Free-tier usage estimate

- **Vercel serverless functions**: effectively unlimited for this traffic level on Vercel's free
  Hobby tier (generous invocation allowance; a few hundred form submissions a month is nowhere
  close to the limit).
- **Make.com**: free tier is commonly 1,000 "operations" per month (confirm current limit on
  Make's own pricing page — it changes). Each form submission uses roughly 2–4 operations
  (webhook trigger + Brevo module + optional list-add + optional notification), so comfortably
  supports a few hundred submissions/month free.
- **Brevo**: free tier's relevant limits are email-sends/day (not contacts) for the automation
  sequence — confirm the current number on Brevo's own pricing page before relying on it at volume.

## Remaining checklist — everything outside this codebase

- [ ] Verify the webhook address in `.env` against Make's own "copy address" for that module.
- [ ] Add `MAKE_WEBHOOK_URL` to Vercel's Production + Preview environment variables, redeploy.
- [ ] Connect your Brevo account inside Make (OAuth, one-time).
- [ ] Create the Brevo custom contact attributes listed in step 3.
- [ ] Create the 9 Brevo lists listed in step 4.
- [ ] Build the Make scenario: webhook → (optional router) → Brevo Create/Update Contact →
      (optional) list-add, deal creation, internal notification.
- [ ] Build the 6-step Brevo Automation workflow (step 5) — **write the actual email copy first**,
      reviewing `references/voice.md`, `references/cta.md` and `references/stats.md`.
- [ ] Run the one real end-to-end test in step 8.2, then delete the test contact.
- [ ] Decide what to do about `branding-preview`'s file-upload form (leave on Formspree
      permanently, or build a multipart-capable follow-up endpoint later).
- [ ] If/when you're confident the new system is solid, you can remove the unused
      `site.formspreeId` fallback paths entirely — not done automatically here, since
      `branding-preview` still actively needs it.
