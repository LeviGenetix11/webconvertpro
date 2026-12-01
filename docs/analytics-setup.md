# Analytics & conversion tracking setup

Everything described here is already wired in code (`src/_includes/layouts/base.njk`,
`src/assets/js/main.js`). None of it does anything until you add real IDs to
`src/_data/site.json` — right now `analyticsId`, `metaPixelId`, `tiktokPixelId`, `googleAdsId` and
`googleAdsConversionLabel` are all empty strings, so no tracking script loads and every
`gtag`/`fbq`/`ttq` call in `main.js` is a safe no-op. This is the "production-ready configuration"
the code is prepared for — you only need to fill in IDs, no further code changes required.

## 1. Google Analytics 4

1. Go to [analytics.google.com](https://analytics.google.com) → Admin → Create a GA4 property for
   webconvertpro.com.
2. Add a Web data stream for `https://webconvertpro.com`. GA4 will show a **Measurement ID**
   that looks like `G-XXXXXXXXXX`.
3. Put that value in `src/_data/site.json` → `"analyticsId": "G-XXXXXXXXXX"`.
4. Rebuild and deploy. The GA4 script now loads on every page, and every event in the taxonomy
   below starts recording.

## 2. Meta (Facebook/Instagram) Pixel

1. Go to [business.facebook.com/events_manager](https://business.facebook.com/events_manager) →
   create a Pixel for WebConvertPro.
2. Copy the **Pixel ID** (a numeric string).
3. Put it in `site.json` → `"metaPixelId": "123456789012345"`.
4. Rebuild and deploy.

Only a generic `Lead` event fires (on confirmed form submission) — no personal data (name, email,
phone) is ever sent to Meta or Google from this code.

## 2.5. TikTok Pixel

1. In [TikTok Ads Manager](https://ads.tiktok.com) → Assets → Events → create a Web Pixel.
2. Copy the **Pixel ID**.
3. Put it in `site.json` → `"tiktokPixelId": "XXXXXXXXXXXXXXXXXXXX"`.
4. Rebuild and deploy. A `SubmitForm` event fires on every confirmed submission, same timing and
   same no-PII rule as the Meta Pixel's `Lead` event above. Available to call manually elsewhere as
   `window.wcpTrackTikTok(eventName, data)`.

## 3. Google Ads conversion tracking

1. In [ads.google.com](https://ads.google.com) → Tools → Conversions → create a new "Website"
   conversion action for each thing you want to count as a conversion (a single "Lead" action
   covering all of them is simplest to start).
2. Google Ads will give you a **Conversion ID** (`AW-XXXXXXXXX`) and a **Conversion label** (a
   short string like `AbC-D1234efG`).
3. Put both in `site.json`:
   ```json
   "googleAdsId": "AW-XXXXXXXXX",
   "googleAdsConversionLabel": "AbC-D1234efG"
   ```
4. Rebuild and deploy. A Google Ads conversion now fires automatically alongside every
   `preview_requested`, `audit_requested`, `resource_download` and `appointment_booked` event — the
   four events that represent a real business conversion, not just a click. You do not need (and
   this code does not use) the separate "global site tag" Google Ads normally asks you to paste —
   it's generated from the same `gtag.js` already loading for GA4.

## 4. Google Tag Manager — optional, not currently used

The current setup loads `gtag.js` (GA4) and the Meta Pixel script directly, which is the simpler
option and is what's implemented. **GTM is worth switching to later if** you start adding more
third-party pixels/tags over time and want to manage them from a web UI without a code deploy each
time. It is not implemented now because it would mean running GTM *and* direct gtag/fbq side by
side (risking duplicate events) or migrating both into GTM — a bigger change than "add an ID,"
and not needed yet for three tags. If you want this later, say so explicitly; it's a real
architecture change, not a config toggle.

## Event taxonomy (fixed names, already implemented)

| Event | Fires when | Params |
|---|---|---|
| `cta_click` | Any element with `data-track-cta="..."` is clicked | `cta_id` |
| `form_start` | First focus into any lead form | `form_id` |
| `form_submit` | **Confirmed** success only — `/api/submit-lead` returned a success response | `form_id` |
| `form_error` | Validation failed, `/api/submit-lead` returned an error, or the network request failed | `form_id`, `reason`: `validation`/`server`/`network` |
| `preview_requested` | Any "free preview" form succeeded (hero, `/preview/`, the bottom full-page form on any page) | `form_id` |
| `audit_requested` | The free website audit form succeeded | `form_id` |
| `resource_download` | A lead-magnet/report/tool request form succeeded (playbook, directory scan, local SEO audit, competitor analysis, growth assessment, branding preview, calculator) | `form_id` |
| `marketing_consent_given` | The optional "send me tips" checkbox was checked at the moment of a successful submission | `form_id` |
| `appointment_booked` | A link pointing at `site.calendarUrl` was clicked (does nothing if `calendarUrl` is empty) | `cta_id` |
| `vsl_start` / `vsl_progress` | Fires once `window.wcpTrackVSL(videoElement, label)` is wired to a video (Phase 2) | `label`, `percent` (25/50/75/100) for progress |
| `portfolio_interaction` | A `.work-card` in the `#portfolio` section is clicked | `label` (the card's heading) |
| `calculator_completed` | The website opportunity calculator's inputs settle for 1.2s after a change | — |

**Duplicate-event prevention:** `form_submit`, the semantic conversion event (`preview_requested`
etc.), and `calculator_completed` all go through a `trackOnce()` guard keyed by event name + form
ID, so a stray double-fire (e.g. a user double-clicking before the button disables) only ever
records once per page load.

## Attribution: first-touch vs. last-touch

- **Last-touch** is the `utm_source`/`utm_medium`/`utm_campaign`/`utm_content`/`utm_term` set
  already included on every form submission — whichever campaign parameters were present on the
  page the visitor was on right before they filled out the form, persisted in `sessionStorage` so
  it survives navigating between pages in one visit.
- **First-touch** (`first_touch_source`, now also submitted with every form) is captured once per
  browser in `localStorage` the very first time someone arrives with UTM parameters or a referrer,
  and is never overwritten by a later visit. This answers "what originally brought this person to
  the site," even if they return directly (bookmarked, typed the URL) weeks later and convert then.

Both are included in every submission to `/api/submit-lead` today — nothing further to configure.

## Consent

The optional "Also send me occasional practical tips... Unsubscribe any time" checkbox on every
form is the express opt-in for ongoing marketing contact. Submitting the form itself (checkbox or
not) is a request to be contacted about that specific inquiry — normal and doesn't need separate
consent under Canada's anti-spam law (CASL), since it's the visitor's own request. The checkbox
exists specifically to distinguish consent for *ongoing* marketing beyond that one reply, which
CASL does treat differently. Only leads whose submission included `marketing_consent=yes` should
ever be added to a recurring newsletter/drip sequence once a CRM is connected (see
`content/crm/lead-pipeline.md`, stage 12).
