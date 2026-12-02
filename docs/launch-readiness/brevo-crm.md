# Phase 5 — Brevo CRM

Full provisioning detail lives in `brevo-setup/README.md` and its JSON configs — this page covers
what changed/was verified in this phase specifically.

## Pipeline stages — confirmed manual-only (re-verified live, not stale)
Brevo's API has read-only pipeline endpoints (`GET /v3/crm/pipeline/details/all`). Confirmed with a
live `PUT` probe on 2026-12-02 → `404`. No create/rename/add/remove-stage endpoint exists.

**Manual rename needed** (Brevo UI → Deals → pipeline settings):
| Current (default) | Rename to |
|---|---|
| New | New Lead |
| Qualifying | Contacted |
| Demo scheduled | Preview Delivered |
| Pending commitment | Proposal Sent |
| In negotiation | Negotiation |
| Won | Closed Won |
| Lost | Closed Lost |

**Manually add** (Brevo UI, since the API can't): Preview Requested, Preview In Progress,
Consultation Booked, Consultation Completed.

## Deal creation — new this phase
`api/submit-lead.js` creates a deal automatically, but **only** for "build my site" form types
(`hero`, `preview`, `contact`, `site-plan`) — not for lead-magnet downloads, audits, or calculator
submissions, per "don't create a deal for every unqualified visitor."

- Dedup: a `DEAL_ID` text attribute is written onto the contact once a deal exists for it. Repeat
  submissions from the same email check this first and skip creating a second deal.
- Stage: new deals land in the default pipeline's first stage automatically. Explicitly passing
  `pipeline`/`deal_stage` attributes was tried and rejected by Brevo's API
  (`"Invalid attribute: pipeline passed"`) — omitting them works correctly since there's only one
  pipeline.
- Best-effort: if deal creation fails (timeout, Brevo error), the lead-capture response still
  succeeds — a secondary CRM enrichment step never blocks the primary job of capturing the lead.
- Verified live twice: local test + Vercel preview, both confirmed a real deal created, linked to
  the right contact, and cleaned up.

## Account limits — internal warning threshold
No automated warning system exists yet for approaching Brevo plan limits (300 emails/day on the
free tier is the relevant one once workflows go live). Check `brevo-setup/README.md`'s cost section
and `monthly-costs.md` for current usage; revisit building an automated check if volume grows
enough to make manual checking unreliable.
