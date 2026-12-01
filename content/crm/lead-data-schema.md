# Standardized lead data schema

**Note (2026-12-01):** this document describes the raw form-field names each `.njk` template
submits. As of the Make.com migration, those fields are the *input* to `api/submit-lead.js`, which
normalizes them into a richer canonical payload before forwarding to Make/Brevo — see
`MAKE-BREVO-SETUP.md`'s payload table for the field names Make and Brevo actually receive (mostly
the same concepts, some renamed/split, e.g. `name` → `first_name`/`last_name`/`full_name`). This
file remains accurate for what each form itself sends; `MAKE-BREVO-SETUP.md` is the one to read for
what happens after that.

Every lead-capture form on the site now submits (or is positioned to submit) a consistent set of
field names, regardless of which form it is. This means a future CRM/Zapier/Make integration can
be built once against this schema, rather than once per form. Field names below are the literal
POST field names sent to `/api/submit-lead` (previously Formspree's — the field names themselves
didn't change in the migration, only the endpoint and transport format, JSON instead of multipart).

| Schema field | Form field name(s) | Collected today? | Notes |
|---|---|---|---|
| Business name | `business` | Yes, all forms except the bottom `lead-form.njk` partial (optional there) | |
| Contact name | `name` | Yes on most forms; optional on the hero form | The hero form skips it to keep the fastest-converting form minimal — acceptable schema variance, documented here rather than silently inconsistent |
| Email | `email` | Yes, every form, required | |
| Phone | `phone` | Yes, required on most, optional on the hero form and the free website audit | |
| Industry | `trade` (free text) or the `service` select on the bottom form | Yes | Free text, not an enum — see "Known limitation" below |
| Service area | `city` or `service_area` | Yes on forms that ask for it | Field name is inconsistent (`city` vs `service_area`) — see "Known limitation" |
| Existing website | `website` | Yes, optional, every form that's relevant | |
| Requested service | `service` (bottom lead-form.njk only) | Partial | Only the full bottom form asks which package (Starter/Growth/Growth Partner); other forms imply the service from which form it is |
| Requested resource | Implied by `data-lead-form` / `source` / `offer` hidden field | Yes, implicitly | e.g. `data-lead-form="growth_playbook"` + `source=growth_playbook` identifies the resource without a dedicated field |
| Lead source | `source` or `offer` hidden field | Yes | |
| Landing page | `landing_page` (hidden, auto-filled from `window.location.pathname` at first visit this session) | Yes | |
| UTM parameters | `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` (hidden, auto-filled) | Yes | Persisted in `sessionStorage` so they survive navigation within one visit |
| First-touch source | `first_touch_source` (hidden, auto-filled) | Yes, added in Phase 1.5 | Persisted in `localStorage` (survives across visits), never overwritten after first capture |
| Consent status | `marketing_consent` = `"yes"` if checked, absent if not | Yes, added in Phase 1.5 | Opt-in checkbox for ongoing marketing contact — see `docs/analytics-setup.md` re: CASL |
| Submission timestamp | `submitted_at` (hidden, auto-set by JS to an ISO 8601 string at the moment of submit) | Yes, added in Phase 1.5 | |
| Lead qualification status | — | No | This is a downstream/CRM-side field, not something the visitor submits. It only exists once a real CRM pipeline is in place — see `lead-pipeline.md` |
| Preview production status | — | No | Same as above — tracked in whatever system fulfills the preview, not on the form |

## Known limitations (current, not fixed in Phase 1.5)

- **Industry is free text**, not a controlled list, except the hero form's `<select>`. This means
  Formspree notification emails will show whatever the visitor typed. Fine for a human reading
  the email; not fine for automated segmentation by trade without added matching logic in a
  future CRM/Zapier step.
- **Service-area field name is inconsistent**: some forms use `city`, the directory scan form uses
  `service_area`. Renaming field names on live forms risks breaking anything already depending on
  the old name (including your own Formspree email templates/filters, if you've set any up) — not
  changed without your sign-off, flagged here as a decision point.
- **"Requested service" is only a real field on the bottom full-page form.** Every other form's
  "requested service" is really "requested resource" (an audit, a report, a download) — these are
  different concepts wearing the same schema label. The table above documents how each form maps
  to the schema rather than forcing every form to collect a field that wouldn't make sense on it.

## How this plugs into Formspree today, and a CRM later

Right now, every submission arrives as a Formspree notification email with `_subject` set to
something like "New lead: hero", plus a dashboard entry in your Formspree account containing all
the fields above. Formspree retains submissions and can forward them to a webhook (see
`crm-evaluation.md` for how this becomes a real CRM integration later, without rebuilding any
form) because every field name is already stable and consistent.
