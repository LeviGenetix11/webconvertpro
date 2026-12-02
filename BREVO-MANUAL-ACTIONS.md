# Brevo: your remaining manual actions

Only what Brevo's API can't do, or what needs your approval. Everything else is done and verified (see `docs/launch-readiness/brevo-verification-2026-12-02.md`). Last updated 2026-12-02.

## 1. Approve the production go-live (one decision, three steps, done together)
The backend confirmation email and the routing fix are on a Vercel **preview** only. When you approve, Claude does these in this order, minutes apart:
1. Deploys the backend to production. `PREVIEW_CONFIRMATION_MODE` is unset at that point, so confirmations stay **off** and nothing changes for leads yet. The routing fix goes live immediately (see note below).
2. Runs `node brevo-setup/cutover-wf1.mjs --apply`. This removes the confirm step from your live Free Website Preview workflow and swaps its 6 stale email copies for fresh ones carrying every fix: sender name, "Hi there,", logo, new Day 1 copy.
3. Sets `PREVIEW_CONFIRMATION_MODE=all` in Vercel production and redeploys.

Steps 2 and 3 must happen together. With only step 3, opted-in leads get two confirmations. With only step 2, they get none.

**Routing fix note:** after step 1, leads from the contact page and the preview forms on Home, Services, Starter, Web Design, Locations and Web Design Ajax join the *Free Website Preview* lists (and, with consent, that nurture). Contact-page leads stop going to *Website Design Leads* / General Inquiry, which now only gets calculator leads.

If you'd rather update workflow #1 by hand instead of step 2: delete its first email (the confirmation), keep the 1-day wait at the start, and in each remaining email change the sender name to `Levi | WebConvertPro`, the greeting to `Hi {{ contact.FIRSTNAME | default : "there" }},` and both logo URLs to `https://webconvertpro.com/assets/img/logo.png?v=2`. For Day 1, paste the copy in section 3.

## 2. Add exit conditions in Brevo's editor (API can't set them)
Open each workflow → workflow settings → the exit / "contacts leave the workflow when" option. Brevo's label for it may differ slightly. Add:

| # | Workflow | Exit when |
|---|---|---|
| 1 | WCP — Free Website Preview Nurture #1 | `CONSULTATION_STATUS` is `booked` **or** `CUSTOMER_STATUS` is `active_customer` |
| 2 | General Inquiry Follow-up | `CONSULTATION_STATUS` is `booked` **or** `CUSTOMER_STATUS` is `active_customer` |
| 3 | VSL Lead Nurturing | `CONSULTATION_STATUS` is `booked` **or** `CUSTOMER_STATUS` is `active_customer` |
| 4 | Website Audit Follow-up | `CONSULTATION_STATUS` is `booked` **or** `CUSTOMER_STATUS` is `active_customer` |
| 5 | Proposal Follow-up | `CUSTOMER_STATUS` is `active_customer` |
| 6 | Customer Onboarding | `CUSTOMER_STATUS` is `past_customer` |
| 7 | Reviews and Referrals | none needed (runs to the end; unsubscribes are handled by Brevo) |
| 8 | Lead Reactivation | `CONSULTATION_STATUS` is `booked` **or** `CUSTOMER_STATUS` is `active_customer` |

Use the values exactly as written (lowercase, underscores). Don't use `PREVIEW_STATUS = delivered` as an exit for #1: Day 3 to Day 14 are meant for after the preview goes out.

How the values get set:
- `CONSULTATION_STATUS = booked`: automatically, by the daily booking sync (`api/check-bookings.js`, noon UTC). A contact can get one more email before it runs.
- `PREVIEW_STATUS = requested`: automatically, by the website on a preview request, once production step 3 is done. `in_progress` / `delivered` are set by you.
- `CUSTOMER_STATUS`: always by you.
- To set them, run `node scripts/set-lead-status.mjs <email> preview delivered` (or `customer active_customer`, `consultation completed`, or `<email> show`). It refuses misspelled values. You can also edit the contact in Brevo, typing the value exactly as above.

## 3. Day 1 copy for workflow #1 (only if you update it by hand)
Template 2 already has this. Paste it only if you edit the live workflow yourself instead of production step 2.

**Subject:** What goes into your homepage preview
**Preview text:** And how to tell us what you want on it.

> Hi {{ contact.FIRSTNAME | default : "there" }},
>
> A quick note on what goes into your preview: your business name, the trade you work in and the city you serve, written directly into the page copy. Not swapped into a generic template.
>
> If there's anything specific you want us to show, like a service you want featured or a competitor you'd like us to look at, reply to this email. If your draft is still in progress we'll work it in. If you've already seen it, tell us what you'd change.

Button: **See examples of our work** → `https://webconvertpro.com/services/`

## 4. Delete template 42
`wf3_general_inquiry.confirm`, id 42: an orphan copy left by an API test. Verified 2026-12-02 that none of the 8 workflows reference it. The API refuses to deactivate or delete it. Templates → find id 42 → delete.

## 5. Review and activate workflows 2–8 when ready
All are **inactive** drafts and verified against the config (trigger list, emails, delays, consent gating, re-entry off). Add the exit conditions from section 2 first. Priority: **Website Audit Follow-up** (fed by the audit form now that routing is fixed) and **General Inquiry Follow-up** (calculators). Proposal Follow-up and Customer Onboarding send without marketing consent, as service email to people you're working with. Confirm you're comfortable with that before activating them.

## 6. Note: workflow #1 is active
You asked to keep all eight inactive. #1 is the workflow you built and activated yourself, so Claude left it running. Deactivate it in Brevo if you want it paused. Opted-in preview requests then get no emails at all until production step 3.
