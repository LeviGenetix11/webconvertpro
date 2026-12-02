# Phases 6–7 — Email automation workflows & compliance

## Templates (done)
All 33 templates across the 8 requested workflows exist in Brevo (ids 1–33, see
`brevo-setup/last-run-report.json`). Content follows `references/voice.md` — no fabricated stats,
testimonials, guarantees, or project-progress claims (onboarding emails ask questions / invite
updates rather than asserting unverified status, per the brief's own instruction).

## Unsubscribe tag — verified, not guessed
No primary Brevo documentation (developers.brevo.com) documents the exact unsubscribe merge-tag
syntax, and help.brevo.com blocks automated fetches. Resolved by sending a real Brevo test campaign
containing `{{ unsubscribe }}` to the account's own inbox and confirming it rendered as a working
link. All 33 templates corrected to use it (`brevo-setup/fix-unsubscribe-tag.mjs`).

## Branded footer — verified live
Logo image + Facebook/Instagram/TikTok links + physical address + reply-to, pushed to all 33
templates via the same script. Confirmed via direct fetch that the logo URL, social links, and
unsubscribe tag are all present in the stored template content.

## Workflows — blocked, not skipped
0 of 8 workflows exist. `POST /v3/automation/workflows` has returned a persistent `503 Service
unavailable` on every attempt: 3 retries in the first session, a bounded-backoff retry (5s/15s/45s)
in a second session ~2 hours later — same result every time, including after the templates/footer
fix. This endpoint was only added to Brevo's API around 2026-11-30, so this reads as a rollout
issue on Brevo's side, not a request problem.

**Next step**: periodically re-run `node brevo-setup/setup.mjs --apply --only=workflows` — fully
idempotent, picks up wherever it left off, no manual cleanup needed between attempts.

## Consent gating — design decision, not a legal ruling
`automation-config.json`'s `requiresMarketingConsent` flags:
- **Requires consent**: wf1 (Free Preview), wf2 (VSL), wf3 (General Inquiry), wf4 (Website Audit),
  wf7 (Reviews/Referrals), wf8 (Reactivation) — all genuinely promotional/nurture in nature.
- **Treated as transactional, no consent flag required**: wf5 (Proposal Follow-up — continuing an
  already-requested transaction) and wf6 (Customer Onboarding — servicing a paid engagement).

Mechanically enforced via 6 dedicated "(Opted In)" lists that only ever receive a contact when
`marketing_consent=true` — Brevo's `added_to_lists` trigger has no built-in consent filter, so this
had to be handled at write time rather than at the trigger.

## What's left once workflows can be created
1. Build the 8 workflows via `setup.mjs` (automatic once Brevo's `503` clears).
2. Review each workflow's consent-gating logic above before activating.
3. Test personalization variables, mobile rendering, and delivery with real test sends (Brevo's
   own "send test email" feature, to your own inbox — not live recipients).
4. Confirm exit conditions (unsubscribe, consultation booked, deal closed) — not yet built, since
   Brevo's workflow step types (`wait_until_event`, `go_to_step`) weren't wired into
   `automation-config.json` yet; revisit once the base workflows exist and can be inspected live.
5. Keep every workflow in draft status (Brevo's API does this automatically) until reviewed.

## Template audit and logo fix (2026-12-02)
- Audited all 39 templates in Brevo: 33 provisioned (ids 1–33) and 6 workflow-owned copies (ids 36–41) that Brevo made when **WCP — Free Website Preview Nurture #1** was built by hand in the UI (now **active**).
- The logo URL `https://webconvertpro.com/assets/img/logo.png` was already valid: HTTP 200, `image/png`, 475×146, no auth required, and every user agent gets it (including Brevo's image proxy). Most likely cause of the broken preview is a cached 404 from 1 Dec, when the templates were created (15:59) before the `.vercelignore` image fix went live (17:06).
- Fix: cache-busted the URL to `logo.png?v=2` (same permanent file) in `brevo-setup/email-wrapper.mjs`, `email-signatures/*` and templates 1–33 via `PUT /smtp/templates/{id}`. Verified afterwards: only the URL changed. Subject, name, copy and active status are untouched. Backup: `brevo-setup/backups/templates-2026-12-02-before-logo-fix.json`.
- All links (site pages, socials, mailto, `{{ unsubscribe }}`) return 200. All 39 footers are byte-identical. There is one sender (`Web Convert Pro <levi@webconvertpro.com>`), and the only placeholders are `contact.FIRSTNAME`, `contact.BUSINESS_NAME` and `unsubscribe`.
- **Workflow emails do NOT inherit template edits.** Brevo copies the template into the workflow when you pick it, and the API returns `404 document_not_found` for those copies (ids 36–41), even though they appear in `GET /smtp/templates`. To change a live workflow email, edit it inside the workflow editor, or replace it after updating the source template. Build future workflows *after* finalizing templates.
- **Greeting fallback (2026-12-02):** `Hi {{ contact.FIRSTNAME }},` → `Hi {{ contact.FIRSTNAME | default : "there" }},` in templates 1–33 (verified via API) and `brevo-setup/email-templates.json`, so a lead with a blank name sees "Hi there,". The 6 workflow-owned copies (ids 36–41) must be edited by hand in the workflow editor.
