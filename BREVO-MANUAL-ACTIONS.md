# Brevo: your remaining manual actions

Only what Brevo's API can't do, or what needs your decision. Last updated 2026-12-02, after the production go-live.

## Done (no action needed)
- **Production go-live (2026-12-02):** the backend confirmation is live (`PREVIEW_CONFIRMATION_MODE=all`), the form routing fix is live, and workflow #1 was rebuilt without its confirm step with fresh email copies (71–75) carrying every fix. Verified on webconvertpro.com with two test leads (each got exactly one confirmation, then both were deleted).
- **Exit conditions** on all workflows that need them, set via the API as "contact added to list":

| # | Workflow | Contact exits when added to |
|---|---|---|
| 1 | WCP — Free Website Preview Nurture #1 | Consultation Leads, Existing Customers |
| 2 | General Inquiry Follow-up | Consultation Leads, Existing Customers |
| 3 | VSL Lead Nurturing | Consultation Leads, Existing Customers |
| 4 | Website Audit Follow-up | Consultation Leads, Existing Customers |
| 5 | Proposal Follow-up | Existing Customers |
| 6 | Customer Onboarding | Past Customers |
| 7 | Reviews and Referrals | none (runs to the end) |
| 8 | Lead Reactivation | Consultation Leads, Existing Customers |

How contacts reach those lists:
- **Consultation Leads:** automatically, within seconds of a booking (Google Calendar push → `api/calendar-webhook.js`), with the daily `api/check-bookings.js` run as a backstop.
- **Existing / Past Customers:** run `node scripts/set-lead-status.mjs <email> customer active_customer` (or `past_customer`). It sets `CUSTOMER_STATUS` and adds the list in one step. If you add the contact to the list by hand in Brevo instead, set the status field too.

## 1. Tell Claude whether you'd added exit conditions to workflow #1
When workflow #1 was rebuilt, Brevo reported it **removed 3 existing exit conditions (ids 13, 14, 15)**. Claude didn't create those, so they were probably added by you in Brevo's editor. They were replaced with the list-based exits above. If yours did something different (e.g. an attribute or segment rule), re-add it in the editor or tell Claude what it was.

## 2. Delete template 42
`wf3_general_inquiry.confirm`, id 42: an orphan copy from an API test. Verified that no workflow references it. The API refuses to delete it. Templates → id 42 → delete.

## 3. Activate workflows 2–8 when ready
All are inactive and verified against the config, with exits set. Suggested order:
1. **Website Audit Follow-up** (the audit form now reaches it).
2. **General Inquiry Follow-up** (calculators).
3. **VSL Lead Nurturing.**

Proposal Follow-up and Customer Onboarding send without marketing consent, as service email to people you're working with. Confirm you're comfortable with that first. Activating sends nothing on its own: each workflow only starts for contacts added to its trigger list afterwards.

## 4. Fix a stray typo in brevo-setup/fix-unsubscribe-tag.mjs
Its first function line reads `wdfunction loadEnvFile(path) {`. Two stray keystrokes break the script, and the change isn't committed. Run `git checkout -- brevo-setup/fix-unsubscribe-tag.mjs` to restore it (Claude was blocked from doing this itself).
