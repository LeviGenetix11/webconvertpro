# brevo-setup — Brevo CRM provisioning

Idempotent scripts that set up WebConvertPro's Brevo CRM: custom contact attributes, lists, email
templates and automation workflows. Safe to re-run any time — everything is matched by name and
skipped if it already exists; nothing is ever deleted or overwritten by these scripts.

## Status as of 2026-12-01

| Resource | Status |
|---|---|
| 24 custom contact attributes | **Done** — created |
| 17 + 6 contact lists (23 total, incl. 6 "(Opted In)" consent-gated lists) | **Done** — created |
| 33 email templates | **Done** — created (ids in `last-run-report.json`) |
| 8 automation workflows | **Blocked** — Brevo's `POST /v3/automation/workflows` returns `503 Service unavailable` on every attempt (confirmed 3 retries, same account/payload that worked for everything else). This endpoint was only added to Brevo's API around 2026-11-30, so this reads as a rollout issue on their side, not a request problem. Re-run `node brevo-setup/setup.mjs --apply --only=workflows` periodically — it's fully idempotent and will pick up wherever it left off once Brevo's endpoint is stable. |
| Deal pipeline stages | **Manual only** — confirmed directly against Brevo's own API reference that there is no create/rename/add/remove-stage endpoint, only read endpoints. See the "Manual step required" block the script prints, or `pipeline-config.json`. |
| Sending domain authentication (SPF/DKIM/DMARC) | **Records obtained, DNS not touched** — see MAKE-BREVO-SETUP.md's DNS section. |

## Running it

```
node brevo-setup/setup.mjs                          # dry run — prints the plan, writes nothing
node brevo-setup/setup.mjs --apply                   # actually provisions everything missing
node brevo-setup/setup.mjs --apply --only=workflows   # retry just the blocked stage later
```

Needs `BREVO_API_KEY` in `.env`, `.env.vercel` (from `vercel env pull`), or the real environment.

## Files

- `contact-attributes.json` / `contact-lists.json` / `pipeline-config.json` — desired CRM shape.
- `field-mapping.json` — payload field -> Brevo attribute, and which list(s) each form type adds a
  contact to. `api/submit-lead.js` mirrors this by hand (not a runtime import) — keep both in sync.
- `email-templates.json` + `email-wrapper.mjs` — the 33 templates' content and shared HTML shell.
- `automation-config.json` — the 8 workflows' triggers/steps, referencing template keys (resolved
  to real Brevo template ids at provisioning time, never hardcoded here).
- `list-ids.json` — a snapshot of real Brevo list IDs, refreshed by `setup.mjs`; `api/submit-lead.js`
  hardcodes a copy of these for runtime speed (no extra API call per form submission) — re-sync by
  hand if a list is ever deleted and recreated (ids are stable otherwise).
- `last-run-report.json` — written after every run; what was created/skipped/errored, and when.

## Before activating any workflow — read this

1. **Unsubscribe link**: every template ships with a `##UNSUBSCRIBE_LINK_NOT_YET_VERIFIED##`
   placeholder in its footer (see `email-wrapper.mjs`'s top comment for why — no primary Brevo
   documentation could confirm the exact merge-tag syntax, and guessing on a CASL-compliance detail
   felt worse than flagging it). Open each template in Brevo's own editor, use its "insert
   unsubscribe link" feature (or confirm the right tag in their help centre), and replace the
   placeholder before any workflow goes live.
2. **Pipeline stages**: rename/add the stages per the script's printed instructions (or
   `pipeline-config.json`) before any automation step that references a specific deal stage.
3. **Consent gating**: `requiresMarketingConsent` / `consentNote` in `automation-config.json` is
   this author's CASL interpretation, not a legal ruling — review before activating, especially
   `wf5_proposal_followup` and `wf6_customer_onboarding`, which are treated as transactional rather
   than requiring consent.
4. Workflows are created in **draft** status by Brevo's API by design — nothing sends until you
   open each one in Brevo and activate it yourself, after reviewing #1–#3.
