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
