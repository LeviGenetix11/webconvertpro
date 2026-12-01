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

## An important finding that applies regardless of which CRM you pick

**Formspree's own help center confirms the free tier is capped at 50 submissions per month, and
webhooks (the mechanism needed to forward a submission to any CRM automatically) are gated behind
Formspree's paid Professional/Business tiers.** With 11 separate lead-capture forms live across
the site today, 50 total submissions/month is a low ceiling once there's real traffic, and no CRM
integration of any kind is possible without upgrading past Formspree's free plan first. This is a
real, immediate decision point — not something code can route around — and it applies before any
of the three CRMs above becomes usable as a live integration rather than a documented future plan.

## Connecting it to the site, now that the Brevo account exists

No form needs to be rebuilt, because `lead-data-schema.md` already standardizes every field name.
The real blocker is still what it was before the account existed: **Formspree's free tier has no
webhooks**, so a submission can't reach Brevo automatically without one extra piece in between.
Two real paths, both doable today without touching this codebase:

**Path A — manual, works right now, zero extra signups.** Open each Formspree notification email
or dashboard entry, and add the contact to Brevo by hand using the exact column list in
`content/crm/phase7-pipeline-automation.md` section 2. Slower, but genuinely live today, and
matches the fields 1:1 so nothing gets lost in translation.

**Path B — automated via Zapier or Make, both free-tier.** Set up a Zap/scenario:
1. Trigger: "New submission" on your Formspree form (Zapier/Make both have a native Formspree
   trigger — no webhook needed on Formspree's side for this, since Zapier/Make poll or use their
   own integration, not Formspree's gated webhook feature).
2. Action: "Create or update contact" in Brevo.
3. Map fields using `lead-data-schema.md`'s table: Formspree's `email`, `business`, `phone`,
   `trade`, `city`/`service_area`, `source`/`offer`, `utm_*`, `first_touch_source`,
   `marketing_consent` → the matching Brevo contact attributes (create custom attributes in Brevo
   for the ones that aren't standard, like `TRADE` or `FIRST_TOUCH_SOURCE`).
4. Only map `marketing_consent = "yes"` leads into any Brevo list used for the nurture automation
   in `content/crm/phase7-pipeline-automation.md` section 3 — everyone else goes into a plain
   contacts list with no automation attached, so consent stays enforced at the integration layer,
   not just on the form.

Free tiers (Zapier ~100 tasks/month, Make ~1,000 operations/month as of the research behind this
doc — confirm current limits) are plenty at current traffic levels; revisit if volume grows.

This is all configuration inside Zapier/Make/Brevo's own dashboards — nothing here requires a code
change or a new credential added to this repo.

## Subdomain decision: not using one

`crm.webconvertpro.com` was considered and dropped (2026-12-01) — Brevo's CRM is accessed directly
at `app.brevo.com` like any SaaS CRM login, not hosted on a custom domain. Nothing points at this
subdomain and nothing needs to; it's not reserved for anything anymore.
