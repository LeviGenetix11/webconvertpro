# WebConvertPro Growth System

Central reference for the lead-generation funnel built on top of the existing WebConvertPro marketing site. Read `CLAUDE.md` first for the site's general rules (voice, SEO, non-negotiables) — this file covers the growth/funnel layer specifically.

**Status as of 2026-11-27: Phases 1, 2 and 4 of the 6-phase plan are built and live in the codebase (not deployed), including the premium flagship landing page (`/digital-growth-assessment/`). Phase 3 is one-fifth built (the calculator); Phase 5 (campaign metadata) now has a full structured resource inventory. Nothing here was invented to look finished; anything not actually built is marked "Not started."**

**A note on a later request to use Gamma and Grok Imagine for this library:** neither tool is available in this environment — there is no Gamma or Grok Imagine integration configured, and nothing here claims to have used them. Every PDF below was produced the same honest way as the original Growth Playbook: real written content, rendered through a branded HTML → Playwright PDF pipeline (`scripts/build-lead-magnets.mjs`, `scripts/build-growth-playbook.mjs`), reusing one shared stylesheet (`content/lead-magnets/_shared-style.html`) so the whole library reads as one coherent system. No Gamma links or Grok-generated imagery exist to hand over.

---

## 1. What this project already had (inspected before building anything)

- **Framework:** Eleventy (SSG) → static HTML, hosted on **Vercel**, auto-deploy on push.
- **Forms:** **Formspree only** (`site.formspreeId` in `src/_data/site.json`), one project ID shared across all forms, differentiated by hidden `_subject`/`offer` fields. No Netlify Forms fallback paths remain active (they're dead code kept only for `formspreeId` being blank).
- **No CRM.** No ESP (email service provider). No serverless functions (`/api` or similar) anywhere in the repo. No PageSpeed Insights, directory-data, or other third-party API wired up.
- **Analytics:** GA4 (`gtag`) and Meta Pixel scaffolding already exist in `src/_includes/layouts/base.njk`, gated behind `site.analyticsId` / `site.metaPixelId` — both are currently **empty strings**, so no analytics actually fire yet. No duplicate tracking scripts were added.
- **An existing, working funnel example:** `/preview/` (the original "free homepage preview" landing page) already had a hero, before/after, steps, FAQ, a Formspree form with hidden UTM/referrer/landing-page fields, and page-specific `gtag`/`fbq` event calls. This page's pattern was reused as the template for every new landing page below, rather than inventing a new structure.
- **Design system:** one hand-written stylesheet (`src/assets/css/styles.css`), reused as-is. No new component families were invented where an existing one (`.bento-card`, `.rows`/`.row`, `.faq`, `.form`, `.page-hero`, `.btn-row`) already covered the need.

Because of this reality, a large share of the original 16-part spec (CRM sync, email automation, PDF generation, paid third-party scanning APIs) **cannot be honestly built without new infrastructure decisions from you** — see §6.

---

## 2. New landing pages (Part 2)

All four reuse the `/preview/` page's proven structure: hero → educational sections → honest "what's measured vs. manually reviewed" section → Formspree form with UTM capture → FAQ → service cross-link. `/preview/` itself was left untouched (already worked, not broken).

| Page | Route | Primary objective | Thanks page |
|---|---|---|---|
| Free website audit | `/free-website-audit/` | Website-audit leads | `/free-website-audit/thanks/` |
| Free local SEO audit | `/local-seo-audit/` | Local SEO leads | `/local-seo-audit/thanks/` |
| Directory visibility scan | `/directory-scan/` | Directory/citation leads | `/directory-scan/thanks/` |
| Free branding preview | `/branding-preview/` | Branding leads | `/branding-preview/thanks/` |

`/preview/` (existing) continues to serve the "Free website preview" objective and already has `/preview/thanks/`.

A sixth landing page, `/digital-growth-assessment/`, is the premium flagship: a qualification form (what sections does this business actually want?) rather than one-size-fits-all, plus a link to download the illustrative sample report so a visitor knows what they're requesting before they fill out the form. It shares `/thank-you/resources/` as its confirmation page, since "we'll follow up to scope it" doesn't need its own dedicated page the way an instant download does.

**Naming note:** the brief asked for flat routes like `/thank-you/website-audit`. This project's established convention is a nested `/<page>/thanks/` page (see `/preview/thanks/`). I kept that convention for consistency and added 302 redirects in `vercel.json` from the flat spec URLs to the real nested pages, so either URL works if it's already in campaign materials:
```
/thank-you/website-preview → /preview/thanks/
/thank-you/website-audit   → /free-website-audit/thanks/
/thank-you/local-seo       → /local-seo-audit/thanks/
/thank-you/directory-scan  → /directory-scan/thanks/
/thank-you/branding        → /branding-preview/thanks/
```
`/thank-you/resources/` is a real page (not a redirect) — it's the generic confirmation target for the calculator's optional email-summary form.

**Honesty decisions made on these pages (see non-negotiables: no fake audit results, no guaranteed rankings):**
- The website audit page explicitly separates "measured" (real Google PageSpeed Insights score, where your site supports it) from "manually reviewed" (design, mobile UX, credibility — by a person) from "not assessed" (can't be checked). **No PageSpeed API key exists yet**, so this page currently promises a person will check PageSpeed manually too, not an instant automated score — update the copy once you wire up the API (see §6).
- The directory scan page uses a **configurable registry** (`src/_data/directories.json`) rather than a hardcoded "we check these 30+ platforms, guaranteed" claim. Copy says "platforms we typically check" and explicitly states results are manually reviewed — never automated, never a guessed "missing."
- The local SEO audit page explicitly states results vary by location/device/search term and makes no ranking guarantees.
- The branding preview page labels its example concepts (reused from `/branding/`'s existing `brandingConcepts.json`) as illustrative, and the logo-upload field has a documented manual fallback ("reply to our confirmation email") in case Formspree's file-upload has an issue.

---

## 3. Lead magnets (Part 4) — what's real vs. deferred

| # | Lead magnet | Status |
|---|---|---|
| 1 | Contractor Website Health Report | **Done, as a fulfillment template.** `content/templates/website-health-report-template.md` is the internal document our team fills in by hand for every `/free-website-audit/` submission — 11 sections matching the spec exactly, each tagged MEASURED / REVIEWED / NOT ASSESSED. Not auto-generated (no PageSpeed API yet — see §6), but no longer just "methodology on a landing page": it's a real, usable template. |
| 2 | Local Visibility Scorecard | **Done, same pattern.** `content/templates/local-visibility-scorecard-template.md`, tied to `/local-seo-audit/`. |
| 3 | 30+ Directory Visibility Report | **Done, same pattern.** `content/templates/directory-visibility-report-template.md`, with the status categories from `src/_data/directories.json`, tied to `/directory-scan/`. |
| 4 | The Contractor's Digital Growth Playbook (15–25 page PDF) | **Done.** A flawed draft appeared in the project at `lead magnets/The-Contractors-Digital-Growth-Playbook-WebConvertPro.pdf` during this session (not created by this work) — it cited an unsourced "70% of searches" stat and only covered 7 of its own 26 promised sections. I kept its genuinely good writing for sections 1–7, removed the unsourced stat, and wrote the missing 19 sections + references in the same voice. The complete, 26-section, brand-styled guide is now built as `content/lead-magnets/contractor-growth-playbook.html` (the editable source) and rendered via Playwright to the real, servable PDF at `src/assets/downloads/contractor-growth-playbook.pdf` (29 printed pages). Landing page at `/resources/contractor-growth-playbook/` with email capture; delivery page at `/resources/contractor-growth-playbook/thanks/` links the real file directly (no false "check your inbox" promise, since no email-automation exists to send it — see §6). **The original flawed PDF in `lead magnets/` was left alone, not deleted** — it's not linked from the site. |
| 5 | Local Competitor Analysis Report | **Done.** `content/templates/competitor-analysis-report-template.md` (fulfillment template, publicly-observable-only data, no fabricated competitor metrics) + a real landing page at `/resources/competitor-analysis/` where a visitor names up to three competitors or asks us to identify them. |
| 6 | Contractor Brand Makeover Kit | **Done, as a fulfillment template.** `content/templates/brand-makeover-kit-template.md`, tied to the existing `/branding-preview/` lead-capture flow (which already has the "illustrative, not a finished deliverable" framing this kit needs). |
| 7 | Website Opportunity Calculator | **Done, fully functional.** See §4. |

All seven original lead magnets have a real artifact behind them — either a fully automated tool (the calculator), a complete downloadable asset (the playbook), or an internal fulfillment template used to honestly answer a manually-reviewed request (the other five).

### 3b. Six more lead magnets, added when asked to finish the full library

| # | Lead magnet | Status |
|---|---|---|
| 8 | Google Business Profile Optimization Checklist | **Done.** 7-page printable PDF, `src/assets/downloads/google-business-profile-checklist.pdf`, built from `content/lead-magnets/fragments/gbp-checklist.html`. Instant download, no form — linked from `/resources/`. |
| 9 | Contractor Website Essentials Checklist | **Done.** 4-page printable PDF (consolidated from an original 7 during the QA pass — see §13) with a self-assessment score and a "top 5 improvements" worksheet. Instant download from `/resources/`. |
| 10 | Website Revenue Opportunity Report | **Done.** 6-page worksheet explaining the same formulas as the live calculator, with one clearly labelled hypothetical example table — points back to the live calculator for instant results. Instant download from `/resources/`. |
| 11 | Digital Marketing Budget Planner | **Done.** 6-page workbook (consolidated from 8): monthly/annual budget tables, CAC and break-even worksheets, a priority matrix, and illustrative (explicitly labelled, not universal) allocation examples by business stage. Instant download from `/resources/`. |
| 12 | The 30-Day Contractor Marketing Action Plan | **Done.** 8-page, week-by-week workbook (consolidated from 13 — each week's assignments and reflection now share one page instead of two near-empty ones) — 5 assignments per week across 4 weeks, a KPI tracker and a 90-day roadmap page. Instant download from `/resources/`. |
| 13 | Complete Digital Growth Assessment | **Done, both halves.** The blank, reusable internal template lives at `content/templates/digital-growth-assessment-template.md` (never published — it stitches together the other five templates' sections plus an improvement matrix and roadmap). The public-facing piece is a 7-page **illustrative sample** PDF (consolidated from 12) built around a fictional business ("Lakeside Home Services," clearly labelled throughout as not a real client), at `src/assets/downloads/digital-growth-assessment-sample.pdf`. Its own landing page, `/digital-growth-assessment/`, has a qualification form so a real assessment is scoped to what the client actually asks for — never all seven sections by default. |

All thirteen now have a real artifact behind them, and `/resources/` lists all thirteen, organized honestly by what's instant vs. manually fulfilled vs. interactive.

**Shared build tooling** (so the whole library stays visually consistent and is easy to update): `content/lead-magnets/_shared-style.html` (one stylesheet reused by every document), `scripts/build-lead-magnets.mjs` (assembles the six fragment-based PDFs above and renders them), `scripts/build-growth-playbook.mjs` (renders the standalone Playbook), `scripts/build-lead-magnet-covers.mjs` (generates the cover-page JPG thumbnails in `src/assets/img/lead-magnets/`, used for `/resources/` cards and available for social/OG use). Re-run the relevant script after editing any fragment.

**Not produced:** separate 1080×1080 square and 1200×630 Open Graph crops for each cover (Part 16 asked for these specific dimensions). The cover JPGs that do exist are full document covers at print proportions; cropping them to the other two sizes is a quick follow-up with the same screenshot pipeline, just not done this round.

---

## 4. Interactive tools (Part 5)

| Tool | Status | Route |
|---|---|---|
| Website Opportunity Calculator | **Done.** Pure client-side JS, real-time, no backend, no email required to see results. Formulas match the spec exactly (inquiries → customers → revenue), with an explicit "revenue-to-spend ratio, not profit" label when a spend figure is entered, and a visible disclaimer that results are hypothetical. | `/tools/website-opportunity-calculator/` |
| Website Readiness Assessment | **Not started.** | `/tools/website-readiness-assessment` (not built) |
| Google Business Profile Checklist | **Not started as an interactive tool** — a printable PDF version exists (lead magnet 8 above) and is genuinely useful on its own. | `/tools/google-business-checklist` (not built) |
| Brand Strength Assessment | **Not started.** | `/tools/brand-assessment` (not built) |
| Digital Marketing Budget Planner | **Not started.** | `/tools/marketing-budget-planner` (not built) |

These four are genuinely easy to build honestly later (self-scored questionnaires, no backend needed) — they were deferred only for time, not because they're infeasible. `/tools/` says so explicitly rather than linking to something that doesn't work yet.

---

## 5. Funnel infrastructure actually built (Part 6, 10, 11)

- **Reusable attribution/tracking module** added to `src/assets/js/main.js`: any `<form data-lead-form="name">` with the standard hidden UTM/referrer/landing-page fields (new partial: `src/_includes/partials/lead-attribution-fields.njk`) gets them auto-filled and fires `<name>_form_start` / `<name>_form_submit` events; any element with `data-track-cta="name"` fires a `<name>_cta_click` event. No PII (name/email/phone) is ever passed to `gtag`/`fbq` — only the event name and `utm_source`. The original `/preview/` page's own inline script was left untouched (it already worked).
- **Lead categorization**: every new form sets a hidden `offer` field (`website-audit`, `local-seo-audit`, `directory-scan`, `branding-preview`, `calculator`) and a `_subject` so each submission arrives distinguishable in your inbox/Formspree dashboard. This is the honest version of "CRM lead categorization" available today — see §6 for what a real CRM integration would need.
- **Navigation**: added a "Resources" dropdown (desktop hover/focus, plain nested list on mobile) linking to all four new pages plus `/tools/`. `Pricing`, `Portfolio`, and the primary "Get my free preview" CTA were left exactly where they were.
- **Homepage**: new "Free tools to grow your business" section (4 cards: audit, local SEO, directory scan, calculator) with a "View all free resources" link to `/resources/`. Placed after the existing services grid, before the before/after section — no existing section was reordered or removed.
- **Contextual cross-links** added (one short section each, not a popup): `/web-design/` → audit + calculator, `/google-business-profile/` → local SEO audit, `/branding/` → branding preview.
- **Marketing consent**: none of the new forms auto-enrolls anyone into a promotional sequence (none exists to enroll into — see §6). Every form's only promise is "we use your details to do the thing you asked for," matching the existing privacy copy pattern.

---

## 6. What requires decisions or credentials only you can provide

These are genuinely not things I can build or fake my way past — they need either an account/budget decision or a credential from you.

| Need | Why it's blocked | What to do |
|---|---|---|
| **CRM** | None exists in this project. No serverless backend exists to post to one securely. | Pick a CRM (or confirm "Formspree + email is fine for now"). If you want one, Vercel supports serverless functions (`/api/*.js`) — that's the secure place to post form data to a CRM's API without exposing its key in frontend code. |
| **Email service provider (ESP)** | None exists. The "email follow-up sequences" in Part 7 are written as **ready-to-paste templates in §8 below**, not active automation. | Pick an ESP (Brevo, Mailchimp, etc.), then wire its API or Zapier/Make automation to Formspree's webhook. Until then, do not tell leads an automated sequence is running. |
| **Google PageSpeed Insights API key** | Needs a (free) Google Cloud API key and ideally a server-side call (the key shouldn't sit in frontend JS with no quota control) — no `/api` functions exist yet to call it from safely. | Get a key at https://developers.google.com/speed/docs/insights/v5/get-started, add a Vercel serverless function, then update `/free-website-audit/` to show the real number automatically instead of "checked by hand." |
| **Directory data provider** | Automated, verifiable checking across 10+ directories needs a paid data provider (e.g. a citation-management API) — none is configured, and scraping directories yourself risks violating their terms. | Decide a budget/provider if you want this automated. Until then, `/directory-scan/` is honestly a manual-review funnel, which is what the brief's own fallback rule allows. |
| **15–25 page PDF guide** | A large, original long-form writing + document-generation deliverable in its own right. | Treat as its own task/session rather than a line item inside this one. |
| **Competitor analysis automation** | Same reasoning as directory data — honest automation needs licensed data; otherwise it's a manual research service. | Decide whether this becomes a paid manual add-on or stays unbuilt. |

**Environment variables** (none of these exist yet; add only once you have the real service):
```
# .env.example additions once the above are decided — do not commit real values
PAGESPEED_API_KEY=
CRM_API_KEY=
CRM_WEBHOOK_URL=
ESP_API_KEY=
```

---

## 7. Campaign attribution (Part 9)

No existing 12-video titles/scripts were found in the project (checked `content/social/`, `content/ads/`) — the table below uses the brief's provisional mapping. `content/ads/utm-guide.md` already defines the UTM convention for this project; the links below follow it exactly (lowercase, hyphenated `utm_campaign`, `organic_social` as the medium for organic posts) rather than inventing a new format.

| Video | Topic | Landing page | Example link (Instagram) |
|---|---|---|---|
| 01 | Contractor website problems | `/free-website-audit/` | `https://webconvertpro.com/free-website-audit/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_01` |
| 02 | Why competitors get found first | `/local-seo-audit/` | `...local-seo-audit/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_02` |
| 03 | Outdated website transformation | `/preview/` | `...preview/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_03` |
| 04 | Website before and after | `/preview/` | `...preview/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_04` |
| 05 | Google Maps visibility | `/local-seo-audit/` | `...local-seo-audit/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_05` |
| 06 | 30+ directory listings | `/directory-scan/` | `...directory-scan/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_06` |
| 07 | Website conversion opportunities | `/tools/website-opportunity-calculator/` | `...tools/website-opportunity-calculator/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_07` |
| 08 | Branding transformation | `/branding-preview/` | `...branding-preview/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_08` |
| 09 | Professional contractor website showcase | `/preview/` | `...preview/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_09` |
| 10 | Online credibility | `/free-website-audit/` | `...free-website-audit/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_10` |
| 11 | Contractor digital growth tips | `/resources/contractor-growth-playbook/` | `...resources/contractor-growth-playbook/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_11` |
| 12 | Complete digital growth solution | `/free-website-audit/` | `...free-website-audit/?utm_source=instagram&utm_medium=organic_social&utm_campaign=contractor_growth&utm_content=video_12` (the `/digital-growth-assessment` page from Part 8 wasn't built this round — see §9 — so this currently points at the nearest real equivalent) |

**To generate the same table for Facebook, TikTok, YouTube Shorts, LinkedIn and X:** swap `utm_source` for `facebook`, `tiktok`, `youtube`, `linkedin`, `x` respectively, keep everything else the same. Capture happens automatically: any visitor who lands with these parameters has them stored (session-scoped) and attached to whichever form they eventually submit, per §5.

---

## 8. Email templates (Part 7) — written, not wired up

These are ready to paste into whichever ESP you choose (§6). **No email sends automatically today — there is nothing to send them with.** Keep them short; this is the structure, not polished final copy.

**Website audit sequence**
1. *Confirmation* — "We're reviewing [business]'s website now. PageSpeed is checked where your site supports it; a person reviews the rest by hand. Expect your summary within [X] business days."
2. *Common problems* — "Here are the five things that cost contractors the most enquiries on their website." (link to `/free-website-audit/`)
3. *Before/after* — one illustrative transformation, clearly labelled as a concept, link to `/preview/`.
4. *How the preview process works* — link to `/preview/` steps.
5. *Invitation to talk* — link to `/contact/?service=not-sure`.

**Local SEO sequence**: confirmation → GBP optimization explainer → directories/citations explainer (link to `/directory-scan/`) → competitor-visibility note (no fabricated competitor data) → invitation to `/google-business-profile/`.

**Directory visibility sequence**: confirmation/report → why consistency matters → what submission/verification involves → how it pairs with local SEO → invitation to `/google-business-profile/`.

**Branding sequence**: confirmation → why consistent branding matters → one illustrative transformation (labelled) → branding+website integration note → invitation to `/branding/`.

**Educational resource sequence** (calculator, future quizzes): deliver the thing requested → one practical tip → a short checklist → calculator invitation (if they didn't start there) → `/preview/` invitation.

Each sequence should only send to someone who gave consent for follow-up. The `/resources/contractor-growth-playbook/` form already has a separate, unchecked-by-default `marketing_consent` checkbox distinct from "send me what I asked for" — use that as the pattern for any other form you add promotional follow-up to. The others don't have one yet since none of them have an active sequence to consent into.

---

## 9. Explicitly not started this round

- Four interactive Part-5 tools as *working tools* (readiness quiz, GBP checklist, brand assessment, budget planner) — all four exist as real printable PDFs or templates instead, which is a genuine deliverable, just not the self-scoring interactive version.
- Any CRM, ESP, or paid third-party API integration (§6) — `crm.webconvertpro.com` is described as still being developed and wasn't reachable from this project; `content/lead-magnets/resource-library.json` has the full field set ready for whenever it is.
- Separate square (1080×1080) and Open Graph (1200×630) crops of each cover image (§3b).

None of these are linked from navigation, the homepage, or `/resources/` in a way that implies they're live and automated, so nothing on the site promises something that doesn't exist.

---

## 10. Files created or modified

**New pages:** `src/free-website-audit/index.njk` (+`thanks/`), `src/local-seo-audit/index.njk` (+`thanks/`), `src/directory-scan/index.njk` (+`thanks/`), `src/branding-preview/index.njk` (+`thanks/`), `src/tools/index.njk`, `src/tools/website-opportunity-calculator/index.njk`, `src/resources/index.njk`, `src/resources/competitor-analysis/index.njk`, `src/resources/contractor-growth-playbook/index.njk` (+`thanks/`), `src/digital-growth-assessment/index.njk`, `src/thank-you/resources/index.njk`.

**New data:** `src/_data/directories.json`.

**New partial:** `src/_includes/partials/lead-attribution-fields.njk`.

**New lead-magnet fulfillment templates** (`content/templates/`, planning material, never published): `website-health-report-template.md`, `local-visibility-scorecard-template.md`, `directory-visibility-report-template.md`, `competitor-analysis-report-template.md`, `brand-makeover-kit-template.md`, `digital-growth-assessment-template.md`.

**New playbook/lead-magnet source assets** (`content/lead-magnets/`): `contractor-growth-playbook.html` (full standalone document), `_shared-style.html` (the one stylesheet every document reuses), `fragments/` (the six newer documents' body content: `gbp-checklist.html`, `website-essentials-checklist.html`, `revenue-opportunity-report.html`, `budget-planner.html`, `30-day-action-plan.html`, `digital-growth-assessment-sample.html`), `resource-library.json` (the full 13-resource CRM/marketing-copy inventory, Parts 15 &amp; 17).

**New build scripts:** `scripts/build-growth-playbook.mjs`, `scripts/build-lead-magnets.mjs`, `scripts/build-lead-magnet-covers.mjs` — re-run after editing any lead-magnet source to regenerate its PDF and/or cover thumbnail.

**New PDFs** (`src/assets/downloads/`, all real and tested, not placeholders): `contractor-growth-playbook.pdf`, `google-business-profile-checklist.pdf`, `contractor-website-essentials-checklist.pdf`, `website-revenue-opportunity-report.pdf`, `digital-marketing-budget-planner.pdf`, `30-day-contractor-marketing-plan.pdf`, `digital-growth-assessment-sample.pdf`.

**New cover thumbnails** (`src/assets/img/lead-magnets/`): one JPG per PDF above, screenshotted from each document's own cover page.

**Modified:** `src/_data/site.json` (nav dropdown, now including the playbook and the digital growth assessment), `src/_includes/partials/header.njk` (dropdown markup), `src/assets/css/styles.css` (dropdown, calculator, directory-chip, consent-checkbox styles, a transparent-header dropdown contrast fix), `src/assets/js/main.js` (reusable attribution/tracking module), `src/index.njk` (new homepage section), `src/web-design/index.njk`, `src/google-business-profile/index.njk`, `src/branding/index.njk` (contextual cross-link sections), `src/resources/index.njk` (now 13 cards), `vercel.json` (thank-you redirects), `scripts/visual-audit.mjs` (added every new page to the existing audit script).

**Left alone, not touched:** `lead magnets/The-Contractors-Digital-Growth-Playbook-WebConvertPro.pdf` — the flawed draft that prompted the Growth Playbook rewrite. It isn't linked from the site and wasn't deleted, since it wasn't mine to remove without being asked.

---

## 11. Build, test and deploy

- `npm run build` — zero errors, all new routes present in `_site/` and `_site/sitemap.xml`; all `/thanks/` pages correctly excluded from the sitemap (noindex respected).
- Playwright sweep across 20 pages × 375/768/1440px: zero horizontal overflow, zero oversized icons, after fixing one real bug caught by the sweep (the nav dropdown was rendering white-on-white on the transparent homepage header — fixed in `styles.css`).
- Calculator manually tested: slider inputs update results in real time, numbers match the spec's formulas exactly, bar chart scales proportionally, mobile layout stacks cleanly with no overlap (double-checked with DOM measurements, not just a screenshot, after a downscaled screenshot made it look like it overlapped when it didn't).
- **Not deployed.** No push, no Vercel trigger. When you're ready: review the diff, then push to the branch Vercel watches.

---

## 13. Lead-magnet editorial & visual QA pass (2026-11-27)

Requested as a follow-up: audit the actual rendered PDFs, not just the source HTML. I rasterized every exported PDF page-by-page (`pdf-to-img`, a temporary dev dependency, removed again afterward) and read every page as an image across all 7 documents (86 pages total before consolidation) — reading source text alone would have missed all three of the following, since they only show up once a page is actually paginated and printed.

**Real bugs found and fixed:**
1. **Every page in every document was roughly half-to-two-thirds blank white space.** `.page { page-break-after: always }` had no minimum height, so Chromium's print pagination forced a hard page break immediately after whatever content existed, leaving the rest of each physical Letter page empty and the footer floating right under the content instead of anchored to the page bottom. Fixed by adding `min-height: 11in` to `.page` in both stylesheets (`content/lead-magnets/_shared-style.html` and the Playbook's own embedded style), and removing `.cover`'s conflicting fixed `min-height: 680px` that would otherwise have overridden it on cover pages specifically. Confirmed fixed by measuring every page's rendered height (now exactly 1056px / 11in, every page, zero exceptions) before and after.
2. **The Playbook's table of contents page overflowed its own printed page by 424px** (crammed how-to-use text + a 26-item TOC onto one page), which is why the original export silently came out as 29 physical pages instead of 28 logical ones. Split into two pages (orientation, then contents) and tightened the TOC's own list spacing; re-measured at 0px overflow.
3. **Two stale internal page references** in the Playbook, introduced by my own re-split/renumbering and missed until I re-read the rendered document: the "common mistakes" chapter said "The 30-day action plan (page 18)" when it's actually on page 27, and the mobile-responsiveness chapter's "Check the mobile stress test from page 8" should have said page 10. Both corrected and verified against the actual rendered page numbers.

**Premium-density pass** (same substance, denser pages, closer to what an established agency's workbook actually looks like — not padding for page count, the opposite): merged single-short-section pages that were each under 30% full onto shared pages wherever the sections were genuinely related. Page counts after: GBP checklist 7 (unchanged, already dense), Website Essentials Checklist 7→4, Revenue Opportunity Report 6 (unchanged), Budget Planner 8→6, 30-Day Action Plan 13→8 (each week's five assignments and its reflection/tracker now share one page instead of two near-empty ones), Digital Growth Assessment sample 12→7. The Playbook stayed at 29 pages (its content was already dense; the only page that needed work was the TOC, already covered above).

**Verified, not just assumed:** every calculation in the Revenue Opportunity Report, Budget Planner (percentage rows all sum to 100%) and the Digital Growth Assessment sample's revenue table re-checked by hand against the stated inputs — all correct. Every `webconvertpro.com/...` link in every document cross-checked against the actual live routes built this session — all resolve. Every "EXAMPLE ONLY" / "HYPOTHETICAL EXAMPLE" / "Not universal recommendations" tag confirmed present on every illustrative section, nowhere omitted. No new unsourced statistics were introduced during either pass.

**Not done, scope boundary:** I did not re-run a fresh editorial pass hunting for subtle wording improvements beyond what the rendering issues surfaced — the prose itself was reviewed once already when each document was first written, and this pass's purpose was specifically to catch what only shows up in the rendered, paginated output.

---

## 12. Honest summary

**Built, real, working today:** 6 landing pages (preview, website audit, local SEO audit, directory scan, branding preview, digital growth assessment) + their thank-you pages, the directory registry, 7 real PDFs (a complete and corrected 26-section guide, two printable checklists, two planning workbooks, a worksheet, and an illustrative premium-assessment sample), 6 internal fulfillment templates covering every manually-delivered lead magnet, the fully functional website opportunity calculator, the resources/tools hubs (now 13 resources), nav + homepage integration, contextual CTAs, reusable UTM/attribution tracking, the 12-video UTM link reference, a full CRM-ready resource inventory with marketing copy for all 13 resources, and three reusable build scripts for the whole library.

**Partially built (templates + structure exist; automated data pulls don't):** the website/local-SEO/directory/competitor/digital-growth reports are manually fulfilled using real templates, not auto-generated — which is explicitly what the brief allows when an API isn't available.

**Not started, and clearly marked as such everywhere it would otherwise be promised:** four of five quiz-style interactive tools (printable PDF versions exist instead where applicable), any CRM/ESP/paid-API integration, and separate square/OG image crops of the cover thumbnails.

**Explicitly not used, because they aren't available:** Gamma and Grok Imagine. No integration for either exists in this environment, so nothing here claims a Gamma document link or Grok-generated image — every PDF was built with the same honest HTML → Playwright pipeline as the rest of this project.

## 14. Homepage restructure, lead-capture infrastructure and reliability (2026-11-28/29)

Two linked phases, both validated with screenshots and an automated test suite before either was
committed:

**Homepage restructure:** two-column hero with an embedded compact lead-capture form; removed
three genuinely redundant sections (a Starter/Growth comparison that duplicated the pricing
section, a "ways to find you" block that duplicated the services bento cards, a duplicate
process-steps CTA band); merged the Starter add-ons pricing table into the main pricing section;
added tracked CTA buttons after before/after, portfolio and pricing; added a sticky mobile CTA bar
site-wide; fixed a pre-existing bug where mobile nav links were invisible on transparent-header
pages. Also replaced the founder intro video with the real commercial cut and rebuilt its poster
frame to remove a baked-in watermark.

**Lead-capture infrastructure (Phase 1.5):** every lead form on the site (11 of them) now submits
asynchronously via `fetch()` with a branded inline success/error message, a retry button,
duplicate-submission prevention, and preserved field values on error — see
`src/assets/js/main.js`. Standardized a fixed conversion-event taxonomy (`form_submit`,
`preview_requested`, `audit_requested`, `resource_download`, `appointment_booked`, etc. — full list
in `docs/analytics-setup.md`) in place of the old one-off-named events, added Google Ads
conversion-tracking wiring, first-touch attribution, and an opt-in marketing-consent checkbox on
every form. Added `content/crm/` (lead data schema, a researched HubSpot/Zoho/Brevo evaluation and
recommendation, the 12-stage lead pipeline architecture, and a full placeholder audit) and
`docs/analytics-setup.md` / `docs/dev-environment.md`. Built a reusable automated test suite
(`npm test`, 16 checks) covering navigation, form validation, mocked success/error/network
failures, retries, duplicate prevention, UTM/consent persistence, conversion-event accuracy,
missing-configuration fallbacks, and a broken-link/missing-asset crawl.

**A real environment bug found and fixed:** `npm run build` previously could silently "succeed"
with a truncated/missing `main.js` when OneDrive's background sync locked a file mid-copy — the
build now retries automatically and fails loudly via `scripts/verify-build.mjs` if a key asset is
missing or zero-byte. See `docs/dev-environment.md` for the fuller (and still not entirely
resolved) story, including a separate, more serious finding that `rm -rf _site` can collaterally
delete an uncommitted file elsewhere in the repo — mitigated by committing new scripts immediately,
not by anything this project can fix from inside itself.

**Not done, flagged as decision points, not silently worked around:** no CRM exists yet (research
only, in `content/crm/crm-evaluation.md`); GA4/Meta Pixel/Google Ads IDs are all unconfigured, so
every tracking event is currently a no-op; Formspree's free tier caps at 50 submissions/month with
webhooks gated behind a paid tier — a real constraint on any future CRM integration; the founder
photo placeholder was investigated but not replaced (the only candidate real asset has a visible
watermark-removal imperfection and a baked-in video caption when cropped to a portrait headshot
frame).

## 15. VSL customer acquisition funnel (2026-11-29)

**Optimized `/preview/` into the VSL landing page**, rather than building a competing duplicate —
it was already the dedicated free-preview page. Added a prominent, responsive video player
(`partials/vsl-player.njk`, reusable, configurable via front-matter `vsl.videoUrl`/`thumbnail`/
`captionsUrl`) directly beside a short compact lead-capture form (same minimal field set as the
homepage hero: business, industry, service area, email required); since the real VSL script and
video are still being produced, the player shows an honest "video coming soon" placeholder rather
than a broken embed or a borrowed stock thumbnail implying a video exists. Added pricing guidance
(reused `pricing-plans.njk`), a dedicated risk-reversal section, a final CTA band, and moved the
founder credibility section earlier in the page flow. Confirmed working end-to-end by temporarily
pointing `vsl.videoUrl` at an existing video file, verifying `vsl_start`/`vsl_progress` events fire
correctly, then reverting to the empty/placeholder state before committing.

**Built the reusable personalized-video-audit template** requested for private outreach:
`src/video-audits/` (an Eleventy collection, same pattern as blog posts — directory data file sets
the layout, permalink, and `noindex: true` automatically), `layouts/video-audit.njk`, and
`content/templates/personalized-video-audit-template.md` — the copy-and-fill-in starting point,
with inline instructions and an explicit reminder never to fabricate findings about a business.
Verified with a throwaway test entry (built correctly at its private URL, confirmed `noindex` and
sitemap-exclusion both work, screenshotted, then deleted — never a real/fake prospect page in the
repo).

**Found and fixed a real regression from Phase 1.5's own sticky mobile CTA bar:** a different,
earlier mobile-CTA mechanism already existed (`footer.njk`'s `.mobile-cta`, configurable per-page
via `mobileCtaHref`/`mobileCtaLabel`, used by 9 existing pages) that the new `sticky-cta.njk`
partial didn't know about — both were fixed-position at the bottom of the screen, competing for
the same space. Consolidated: the new two-button bar (call + preview, matching the original "Mobile
sticky CTA bar" requirement more completely than the old single-button version did) now respects
the existing `mobileCtaHref`/`mobileCtaLabel` override, and the old single-button mechanism was
removed.

**Also found:** the live dev server's own background rebuild-on-file-change (`npm start`) isn't
protected by the `verify-build.mjs` retry/verify wrapper the way `npm run build` is — it can hit
the same OneDrive lock and silently leave `main.js` missing until the dev server is restarted or a
protected `npm run build` is run. Documented as a known gap rather than silently worked around;
not fixed, since wrapping Eleventy's own `--serve` watch process would be a larger change.

Automated test suite extended to 18 checks (added VSL-placeholder and `/preview/` short-form
coverage). All passing.

## 16. Interactive portfolio (2026-11-29)

Transformed the homepage portfolio from static screenshot cards into an interactive demonstration:
industry filter tabs (All/Roofing/Renovations/Landscaping), a full-screen preview modal per card
with a Desktop/Tablet/Mobile frame-size toggle, and — for the one card where real paired assets
already exist (the Oakline renovation concept) — a genuine interactive before/after drag slider
inside the modal, reusing the same asset pair as the homepage's dedicated before/after section
rather than fabricating new ones. Added feature-highlight tags and a standardized "Get a website
like this" CTA per card, and a link to the branding page's existing concept gallery rather than
duplicating it. CTAs currently point to `/contact/?service=...&trade=...` since the industry
landing pages (Phase 4) don't exist yet — update these once they do. Test suite extended to 22
checks (added 4 portfolio-specific tests). All passing.

## 17. Homepage hero redesign — reverted to pre-session layout + new dedicated preview section (2026-11-29)

Per explicit user feedback that the embedded hero form and relocated mockup image were not
working visually: restored the original two-column hero (headline/CTAs left, large device mockup
right, using CSS grid named areas so trust indicators correctly reorder to after the mockup on
mobile rather than before it) and removed the lead-capture form from the hero entirely. Found and
fixed a real contrast bug while restoring this: the "Explore Our Work" ghost button had no
dark-background override for the `.hero` class specifically (only `.section--ink`/`.section--deep`
had one), rendering dark-on-dark and effectively invisible — this existed before this session's
hero-form experiment and was only now caught against the restored layout.

Built a new dedicated `#free-preview` section directly below the hero (light background for
contrast against the dark hero): the relocated form, now in its own premium white card
(`.form--card` modifier, box-shadow only — reuses the same `.form` styling/behavior/tracking
everywhere else, nothing about its submission logic changed), beside copy explaining the offer and
a compact 3-step process (`.steps--compact`, a new stacked variant of the existing numbered-steps
component for use in a half-width column). `scroll-margin-top` on the section ensures the sticky
header never covers the heading when a CTA scrolls to it. Updated every "free preview" CTA that
previously pointed elsewhere (the three mid-page homepage CTAs that fell back to the bottom `#plan`
form, the sitewide nav button, and the sitewide sticky-bar fallback) to point to `/#free-preview`
instead — the bottom `#plan` full-form section itself was left untouched, a deliberate second,
fuller capture point for visitors who read the whole page rather than a duplicate to remove.

Verified: smooth-scroll from every updated CTA lands on the heading without the header obstructing
it; the relocated form submits through the exact same async success/error/retry system unchanged;
mobile section order matches spec exactly (headline → description → CTAs → mockup → trust → new
section); all 22 automated checks still pass.

## 18. Eight industry landing pages (Phase 4, 2026-11-29)

Built from one shared, data-driven layout (`src/_includes/layouts/trade-page.njk`, same collection
pattern as blog posts — `src/trades/trades.json` sets the shared layout/permalink) so structure and
JSON-LD stay consistent, while every page's actual copy (pain points, recommended features, local
SEO guidance, branding note, FAQs) is genuinely distinct per trade, not a template with the name
swapped: `/roofing/`, `/hvac/`, `/plumbing/`, `/renovations/`, `/landscaping/`, `/electrical/`,
`/painting/`, `/general-contractors/`. Checked `used-keywords.md`/`keyword-map.md` first — these
were already queued there as "Trade pages (later)", nothing duplicated. Primary keywords are
unverified (topical judgment only, no Semrush units) and logged as such.

Each page's "website design demonstration" uses a real existing portfolio concept image where one
exists for that exact trade (roofing, renovations, landscaping), and the homepage's reusable live
`.mock-new` HTML mockup, re-skinned with trade-specific copy, for the four that don't (HVAC,
plumbing, electrical, painting, general contracting) — honest either way, nothing implies these are
real client sites. Fetched 5 real lifestyle photos from Pexels for trades that had none
(`scripts/fetch-trade-photos.mjs`, same pattern as the existing blog-photo pipeline) after the
first general-contracting result turned out to be a large commercial high-rise site — wrong fit
for a home-improvement positioned business — and was swapped for a residential home-addition photo
instead.

Wired internal linking both directions: the homepage's industry tiles (previously unlinked images)
and the portfolio's four "Get a website like this" CTAs (previously generic `/contact/` links) now
point at the matching trade page; each trade page cross-links to the other seven.

Caught and fixed a real content bug before shipping: a blanket `| lower` Nunjucks filter on
`tradeName` turned "HVAC" into "hvac" in several headings, reading as a typo. Replaced with an
explicit `tradeNameLower` field per trade (kept as "HVAC" there, lowercased naturally elsewhere),
and rewrote one heading ("What your hvac/roofing/etc. website could look like") to sidestep a
related a/an grammar issue rather than add still another per-trade field.

Test suite extended to 24 checks (2 new: all 8 pages load with unique titles and a working form;
homepage/portfolio links resolve to the right trade pages). Two failures seen on one run turned out
to be the same transient flakiness documented earlier in this file (font-load race in the visual
audit; resource contention closing the portfolio modal) — both confirmed passing in isolation and
on a clean re-run, not real regressions.

Not yet done, flagged rather than silently skipped: per-city variants of each trade page (e.g.
"roof repair Whitby") are queued in `keyword-map.md` but not built.

## 19. Lead-magnet ecosystem reorganization (Phase 5, 2026-11-29)

Reorganized `/resources/` from one flat 13-card grid into: a featured section (Free Website
Preview, Free Website Audit, Local Visibility Report, Competitor Analysis — the four the brief
asked to prioritize, including Free Website Preview which wasn't on this page at all before), then
the same 13 resources grouped under the six customer-goal categories asked for (Improve my
website, Increase my local visibility, Improve my branding, Understand my competitors, Identify
revenue opportunities, Learn digital marketing), with jump links at the top. Every existing URL
and form is untouched — this only reorganizes how they're presented, not their functionality.

Audited the three prioritized "report" pages (free website audit, local visibility report,
competitor analysis — `/preview/` already had its own equivalent via Phase 2's before/after demo
and 3-step process) against the requested checklist and found the same two genuine gaps on all
three: no sample of what the actual deliverable looks like, and no explicit "what happens after
you submit" timeline. Fixed both: each page now has an illustrative sample (a findings-summary
card for the two audits, a real side-by-side comparison table for competitor analysis — the format
the brief specifically asked for there), clearly labeled as an illustrative example with a
fictional business, plus a 3-step delivery-process section stating the one-business-day turnaround
already promised elsewhere on the site. CRM lead-source attribution (`source`/`offer` hidden
fields) and consent-based follow-up (the opt-in checkbox) were already in place on every form from
Phase 1.5 — nothing new needed there.

Test suite: 24/24 passing, no changes needed to the suite itself this phase.

## 20. Three new lead-generation tools (Phase 6, 2026-11-29)

Built `/tools/missed-call-calculator/` (same real-time client-side pattern as the existing website
opportunity calculator — monthly calls, estimated % missed, % of those that were genuine
opportunities, closing rate, job value — with the same honest "hypothetical, not a forecast"
disclaimer, since none of these inputs come from an actual phone system),
`/tools/review-generation-toolkit/` (review request templates for text/email/in-person, a QR code
generator for the business's own Google review link via the free api.qrserver.com service, a
printable request card using a new `@media print` stylesheet, and response templates — opens with
an explicit "never review-gate, never incentivize, never fake" section before any template, per
the brief), and `/tools/social-media-calendar/` (pick a trade, get a generated 30-day calendar —
15 post-type templates cycled across 30 days, substituted with the selected trade, also printable).

Caught and fixed a real bug before it shipped broadly: the social calendar's post templates used
`{{trade}}` as a placeholder for client-side JS string substitution, not realizing Nunjucks
processes `{{ }}` anywhere in an `.njk` file, including inside inline `<script>` blocks — it was
silently rendering `{{trade}}` to an empty string at *build* time, so every generated post read
"...calling a  pro" with the trade missing. Fixed by switching the JS-side placeholder to
`__TRADE__`, which Nunjucks has no reason to touch.

Did not build a Google Maps visibility heatmap, per the brief's own instruction not to without a
reliable data source — still true, still undocumented anywhere as newly available, so still
deferred. Noted plainly on `/tools/` rather than left unmentioned.

Wired into both `/tools/` and the relevant `/resources/` goal categories (missed-call calculator
under "Identify revenue opportunities", review toolkit under "Increase my local visibility", social
calendar under "Learn digital marketing"). Test suite extended to 27 checks (3 new: calculator math
correctness, QR image generation, and the trade-substitution bug specifically — so it can't silently
regress). All passing.

## 21. Customer acquisition automation architecture (Phase 7, 2026-11-29)

New document: `content/crm/phase7-pipeline-automation.md`, building on the three Phase 1.5
CRM documents (`lead-data-schema.md`, `crm-evaluation.md`, `lead-pipeline.md`) rather than
replacing them. It audits every one of the 12 live lead-capture forms against the standardized
schema, designs the Brevo nurture-sequence trigger/wait/action logic so it's ready to paste in the
moment that account exists, specifies an interim manual-tracking spreadsheet (exact column headers,
so it imports cleanly into a real CRM later with no remapping), states the CASL unsubscribe
requirement plainly, and gives a GA4 funnel-exploration recipe using events that already fire today.

Caught and fixed a real bug during the audit: the `/preview/` form's hidden field was
`name="service" value="free-preview"`, not `source`/`offer` like every other form. That collided
with the *other*, legitimate meaning of `service` on the bottom package-selector form (Starter /
Growth / Growth Partner) — same field name, two different meanings depending which form sent it,
which would have broken any CRM field-mapping built against `lead-data-schema.md`. Fixed to
`name="source" value="preview"`. Verified nothing else depends on the old field (tracking keys off
`data-lead-form`, unchanged) and re-ran the full suite — still 27/27, including the `/preview/`
form submission check specifically.

**Still genuinely blocked, stated plainly rather than faked:** no CRM tag has ever been applied
automatically, no nurture email has ever been sent, no lead has ever been auto-scored — all of that
needs a real Formspree plan upgrade (free tier has no webhooks) and a Brevo signup first, neither
of which this phase creates, per the standing instruction against paid accounts/credentials.

## 22. Real appointment booking live; honest service-area map instead of a fabricated heatmap (2026-11-29)

**Appointment booking connected.** `site.calendarUrl` was blank from Phase 1.5 onward — every
"Book a free audit"/"Book a time" button sitewide (header, homepage, pricing plans, sticky mobile
CTA, thank-you-page appointment block) was built to use it the moment it was set, with no further
code change needed. Set to the real Google Calendar/Meet booking link. Updated the three docs that
described it as unconfigured (`content/brand/offers-and-pricing.md`,
`content/crm/placeholder-audit.md`, `content/seo/gbp-webconvertpro.md`) and replaced the old "absent
when unconfigured" test with 2 new checks confirming the block renders with the correct href.

**Google Maps ranking heatmap — still not built, by design.** Asked directly about this: a real
rank-position heatmap (the Local Falcon/BrightLocal style — search ranking at a grid of points
around a location) needs a paid geo-grid rank-tracking account that doesn't exist here, and nothing
in this stack (including Semrush's Position Tracking toolkit, checked directly) produces that kind
of grid data — only city-level keyword rank, which isn't the same thing. Faking a heatmap would
violate the project's proof rule as directly as a fake testimonial would. Given the choice between
getting a paid grid-rank account, trying Semrush's more limited real data, or building something
honestly different, the call was: **build a real service-area map instead, with no ranking claim
at all.**

Added to `/locations/`: an interactive Leaflet.js map (CDN, no API key, no billing — OpenStreetMap
tiles) with a real pin for every one of the 31 cities/districts the service-area page already lists,
using genuine public town-centre coordinates. Ajax (home base) is marked distinctly in green;
everywhere else in brand blue. Clicking a pin opens a popup linking to that city's region card
further up the same page. The section's own copy states plainly that this shows coverage, not
search ranking. Updated `/tools/` to stop describing the "heatmap" gap in isolation and point to
this page instead.

Caught two bugs in testing, both before they reached the regression suite permanently:
- The dev server itself hung after several rapid back-to-back file edits mid-session (unrelated to
  the map code — confirmed by the homepage also going unresponsive) — restarted cleanly, no data
  lost, consistent with the known OneDrive dev-server fragility already documented in
  `docs/dev-environment.md`.
- `scripts/visual-audit.mjs`'s icon-size sweep flagged Leaflet's internal SVG marker-renderer layer
  as an oversized icon (it legitimately spans the whole map pane) — added a scoped exclusion for
  `.coverage-map`, the same pattern already used for logos/mockups/photo frames.

Also caught a bug in my own new test: an over-broad regex (`/heatmap|ranking/i`) flagged the page's
own pre-existing, legitimate copy ("...built to get you ranking in the map pack for your city") as
if it were a fabricated claim. Narrowed the check to the map section specifically and to the word
"heatmap" alone — the actual thing that would misrepresent this as ranking data.

Test suite now 29 checks, all passing.
