# CRM evaluation — HubSpot vs. Zoho CRM vs. Brevo

**Decided and account created: 2026-12-01 — Brevo, per the recommendation below.** HubSpot and
Zoho sections below are kept for the record of why Brevo was chosen, not as live options still
under consideration. No API key or credential for the new account has been added anywhere in this
codebase — see "Connecting it to the site" below for what that actually requires. Figures below are
from web research done November 2026, mostly third-party pricing-comparison sites (flagged where a
vendor's own help center was the source, which is more reliable) — **verify current numbers on
Brevo's own pricing page before relying on any free-tier limit mentioned below**, since third-party
figures conflicted on several details.

## Recommendation: start with Brevo

For a solo operator running this alongside a full-time job, **Brevo** is the best fit of the three:

- Its free plan bundles **CRM (contacts, a sales pipeline, up to 50 open deals) and marketing
  automation (multi-step email sequences, up to 2,000 contacts in active automations) in one
  tool** — this is the one that matters most for you, since it means you can build "new lead →
  wait 3 days → automated follow-up" sequences without paying anything, which neither competitor
  offers for free (see below).
- 300 emails/day free sending (no separate email tool needed for nurture sequences).
- Reported up to 100,000 stored contacts free (unverified by vendor source — confirm before
  relying on it, but even a conservative reading of third-party figures puts it well above what
  HubSpot's free tier allows).
- Generally regarded as simpler to set up than Zoho for someone without CRM admin experience.

**Trade-off:** Brevo's CRM/pipeline features are lighter than HubSpot's — fine for "track a lead
from inquiry to closed," less fine if you later want granular deal-stage reporting or a sales
team. Revisit if WebConvertPro grows beyond one person handling sales.

## HubSpot CRM

- Free CRM has no expiration, but third-party sources largely agree the free tier caps out around
  **2 users, ~1,000 contacts, 2,000 marketing emails/month, and — the significant one for you —
  no multi-step automation on the free tier.** Automation is what makes "manage the pipeline
  without hours of daily manual prospecting" possible, so this is the deciding factor against
  HubSpot for now.
- Best-in-class CRM UX and reporting; worth reconsidering once you're ready to pay per seat
  (reported starting around $7–20/seat/month depending on bundle — sources disagreed, confirm
  directly) specifically for its automation tier.

## Zoho CRM

- Free edition supports up to 3 users and, notably, **does include workflow automation** (unlike
  HubSpot's free tier) plus a generous 5,000 calls/day API allowance.
- Two real downsides for your situation: third-party sources report **no customer support on the
  free tier**, and Zoho's admin/configuration UI is widely considered the steepest learning curve
  of the three — directly against your stated priority of simplicity and low maintenance for
  someone with a full-time job elsewhere.
- Worth a second look only if you're comfortable with more hands-on configuration in exchange for
  more powerful free automation than HubSpot offers.

## Superseded: the Formspree-webhook blocker below (resolved 2026-12-01)

The next two subsections describe the situation **before** the Make.com migration — kept for
historical context, not as current guidance. **As of 2026-12-01, Formspree is no longer the
transport for 11 of the site's 12 forms.** Every form except `branding-preview` now posts straight
to this site's own `/api/submit-lead` serverless function, which forwards directly to a Make.com
webhook — no Formspree submission-count ceiling, no Zapier/Make-polling-Formspree middle step, and
no waiting on a Formspree plan upgrade. See `MAKE-BREVO-SETUP.md` at the repo root for the current,
authoritative setup guide — it supersedes "Path A" and "Path B" below entirely for those 11 forms.

`branding-preview` (the one form with a file upload) is the sole remaining exception still using
Formspree directly, for the reason explained in `MAKE-BREVO-SETUP.md`'s "Known exception" section.
Formspree's free-tier submission cap (below) still applies to that one form only.

### (Historical) Formspree's free-tier submission cap

Formspree's own help center confirms the free tier is capped at 50 submissions per month, and
webhooks (the mechanism that would have been needed to forward a Formspree submission to any CRM
automatically) are gated behind Formspree's paid Professional/Business tiers. This was the reason
the direct-webhook architecture in `MAKE-BREVO-SETUP.md` was built instead of routing through
Formspree at all for most forms. It remains relevant only to `branding-preview`'s volume.

### (Historical) Path A / Path B — manual entry or a Zapier/Make-polls-Formspree bridge

These were the two options considered before the direct-webhook migration: manually copying
Formspree submissions into Brevo, or a Zapier/Make scenario polling Formspree's "List Form
Submissions" action on a schedule (Formspree has no instant trigger in either tool — confirmed
during this research). Both are now unnecessary for every form except `branding-preview`, which
could still use either approach if you want it in Brevo without building multipart support — see
`MAKE-BREVO-SETUP.md`'s checklist.

## Subdomain decision: not using one

`crm.webconvertpro.com` was considered and dropped (2026-12-01) — Brevo's CRM is accessed directly
at `app.brevo.com` like any SaaS CRM login, not hosted on a custom domain. Nothing points at this
subdomain and nothing needs to; it's not reserved for anything anymore.
