# CRM evaluation — HubSpot vs. Zoho CRM vs. Brevo

**No account has been created for any of these.** This is a research/recommendation document
only, per your instruction not to create paid accounts or hardcode credentials. Figures below are
from web research done November 2026, mostly third-party pricing-comparison sites (flagged where a
vendor's own help center was the source, which is more reliable) — **verify current numbers on
each vendor's own pricing page before committing**, since third-party figures conflicted on
several details.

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

## An important finding that applies regardless of which CRM you pick

**Formspree's own help center confirms the free tier is capped at 50 submissions per month, and
webhooks (the mechanism needed to forward a submission to any CRM automatically) are gated behind
Formspree's paid Professional/Business tiers.** With 11 separate lead-capture forms live across
the site today, 50 total submissions/month is a low ceiling once there's real traffic, and no CRM
integration of any kind is possible without upgrading past Formspree's free plan first. This is a
real, immediate decision point — not something code can route around — and it applies before any
of the three CRMs above becomes usable as a live integration rather than a documented future plan.

## How the integration will work later (any of the three)

No form needs to be rebuilt to add a CRM later, because `lead-data-schema.md` already standardizes
every field name:

1. Formspree (on a plan with webhooks) → sends each submission's fields to a webhook URL, or to
   Zapier/Make, the moment it's submitted.
2. Zapier/Make (both have free tiers with monthly task limits — confirm current limits before
   relying on them for volume) maps the standardized fields to the CRM's contact/deal fields.
3. The CRM applies the pipeline stages and automation triggers defined in `lead-pipeline.md`.

This is configuration, not new code — the forms you have today are already shaped correctly to
feed into this.
