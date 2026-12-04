# WebConvertPro: deployment readiness

Audit date: 2026-12-04. Covers everything on `main` that isn't yet in production: commits `0dfaab4` (automatic lead emails, audit drafts, consent banner), `2f3a568` (repositioning), and this audit's changes. Every result below was run during this audit. Anything not tested is marked as such.

## Final launch status: **READY WITH KNOWN LIMITATIONS**

**Update 2026-12-04 (owner decisions):** the P0 blocker is resolved.
- `LEAD_EMAILS_MODE=on` is set in Vercel Production (verified via `vercel env ls`).
- `PAGESPEED_API_KEY` is set in Production + Preview. Verified with a live PageSpeed call, and a full audit of webconvertpro.com now reaches 100% score coverage.
- Turnaround times are confirmed by the owner.
- City pages stay as they are: the region → town layout on `/locations/`, no individual city pages.
- A temporary `/terms/` page is added.

**Before relying on the legal pages:** review the privacy policy and replace the temporary terms with lawyer-reviewed ones. Deployment still needs the owner's explicit go-ahead.

Original condition (now met): `LEAD_EMAILS_MODE=on` set in Vercel Production before the push. Lead capture, emails, the instant check, security controls and the build are verified. The limitations below are features the brief describes that **do not exist yet**. They're hidden, not exposed half-built.

---

## 1. Executive summary
- **What works now:**
  - Every form posts to `/api/submit-lead`, which writes to Brevo and sends the right confirmation or deliverable email.
  - The owner gets a task email.
  - Website-audit and Visibility Report requests also get an automated, fact-only audit draft that a person reviews before it's sent.
  - The new instant check gives real preliminary findings and a transparent score with no contact details required.
  - Consent withdrawal is enforced in seconds.
  - Bookings sync instantly.
- **Security:**
  - The crawler is hardened against SSRF, including DNS rebinding.
  - A CSP and other security headers are set and tested in a real browser.
  - The production dependency tree is empty, with 0 vulnerabilities.
  - Secrets stay server-side.
- **What the brief asked for that isn't built:**
  - a report dashboard
  - PDF reports
  - a database or job queue
  - automated Google Business Profile matching
  - automated competitor analysis
  - persistent spend caps
  - bot protection (Turnstile)
  - error-tracking SaaS

  The product is deliberately a **human-reviewed emailed report**, with Brevo as the system of record. See section 3.

## 2. Actual implementation status (verified in the repo)
| Area | Status | Notes |
|---|---|---|
| Lead capture (all 13 forms → `/api/submit-lead` → Brevo) | ✅ Live in prod (older version) | Name + email only required. Field routing fixed. |
| Visibility Report request funnel `/free-visibility-report/` | ✅ Built, tested on preview | Renamed from "assessment" this audit. Old URLs 308-redirect. |
| Instant preliminary check (`/api/quick-check`) | ✅ Built, tested on preview | Fact-only, no PageSpeed, no storage, rate limited, kill switch |
| Scoring engine + methodology page | ✅ Built, unit tested | `/visibility-report-methodology/` renders weights from the engine itself |
| Human-reviewed full report (draft note → signed review link → email) | ✅ Built, live-tested on preview (prior round) | Score is recomputed from approved findings only |
| Automatic confirmation/deliverable emails (11 kinds) | ✅ Built, live-tested on preview | Behind `LEAD_EMAILS_MODE` / `PREVIEW_CONFIRMATION_MODE` |
| Owner task notifications | ✅ | Now sent **before** the response, every time. The audit draft follows separately. |
| Consultation booking | ✅ Live in prod | Google Appointment Schedule. Instant sync via push notifications, plus a daily backstop. "What to expect" email. |
| Consent withdrawal / unsubscribe enforcement | ✅ Live in prod | Brevo webhook → opted-in lists removed. Workflow exit conditions set. |
| Consent-gated analytics (GA4/Ads/Meta/TikTok) | ✅ Built, tested | No IDs configured yet, so nothing loads today |
| Case studies | ✅ Architecture only | `_data/caseStudies.json` is empty, so no pages. Portfolio clearly labelled as concepts. |
| Report dashboard / PDF download | ❌ Not built | The report is an email. No fake dashboard exposed. |
| GBP matching, reputation, competitor automation | ❌ Not built | Done by a person in the full report. Needs Google Places API + billing (P2). |
| Database / job queue | ❌ Not used by design | Brevo (contacts, attributes, notes) is the store. Background audit uses `waitUntil` (bounded to 60 s). Owner is always notified first. |
| Persistent rate limits / spend caps | ⚠️ Partial | In-memory per instance. The instant check costs nothing (no paid API). PageSpeed is free (25k/day) and has a kill switch. |
| Bot protection | ⚠️ Partial | Honeypots + rate limits. No CAPTCHA/Turnstile (P1). |
| Error monitoring | ⚠️ Partial | Structured JSON logs (no PII) + `/api/health`. Vercel Hobby keeps logs ~1 h. No Sentry (P2). |
| Navigation: Locations top-level, mega menus | ⏸️ Deferred by owner | "Keep the nav as is for now" (2026-12-04). Locations is reachable from Services → Service areas and the footer. |
| City location pages | ✅ Built 2026-12-04 (owner request) | **37 pages: every town on `/locations/` plus Durham, York, Peel, Halton and GTA hubs** (the first batch was 13 at `/locations/<slug>/`: Ajax, Pickering, Whitby, Oshawa, Scarborough, Toronto, Markham, Vaughan, Richmond Hill, Mississauga, Brampton, plus Durham Region and Greater Toronto Area hubs. Data in `src/_data/cityPages.js`, template `src/locations/city.njk`. Each page has its own local copy (average text overlap between pages 22%). No fake addresses and no per-city LocalBusiness: Service schema with `areaServed`. The `/locations/` region → town layout is kept, with town pills linking to the pages. ). All 37 are in the sitemap; average text overlap 25%, max 30%. Owner should skim town facts and watch Search Console for pages that earn no impressions. The `/web-design/<city>/` stubs stay `noindex`. |
| Terms page | ⚠️ Temporary | `/terms/` added at the owner's request (interim terms built only from facts already on the site), linked in the footer. Must be replaced by lawyer-reviewed terms. |

## 3. Completed fixes in this audit
1. **Crawler SSRF hardening** (`lib/safe-fetch.js`, new):
   - The IP is checked at connect time, which closes DNS rebinding.
   - Every redirect hop is re-validated.
   - Integer, hex and octal IPs are blocked, as are IPv6, v4-mapped and NAT64 forms and cloud metadata.
   - Only ports 80/443, no credentials, size caps (including after decompression), a deadline, and robots.txt is respected.
2. **Instant check** (`api/quick-check.js` + UI): preliminary results before contact details, prefilling the report form, kept in sessionStorage so nothing is lost.
3. **Scoring** (`scoreFindings`): coverage-aware, and missing data is never negative. **Methodology page** generated from the engine's own config.
4. **Report email:**
   - shows the score and its coverage
   - links to the methodology
   - CTAs: "Discuss My Visibility Report" (booking), "Explore Recommended Services", and "Request My Free Website Preview" when website issues are found
5. **Branding:**
   - "Visibility Report" naming and the primary CTA "Get My Free Visibility Report" across the site, the docs and email template 86.
   - The blog post CTA now leads with the report.
   - The duplicate Organization schema on `/contact/` and `/web-design-ajax/` (old slogan) is aligned with the homepage.
6. **Owner notifications:** the task email goes out synchronously before the background audit, so no lost requests if the audit times out.
7. **Dependencies:** removed `@vercel/functions` (it pulled in a vulnerable `ws`) in favour of a local `waitUntil`. Production dependencies: none, `npm audit --omit=dev` = 0.
8. **Security headers:** CSP, COOP, a tighter Permissions-Policy, and SRI on the Leaflet CDN files. Function `maxDuration` is set.
9. **`/api/health`:** public `{ok:true}`. With the cron secret, it reports configuration and problems.
10. **Privacy policy:** rewritten to match actual behaviour. Pending legal review.
11. **`.env.example`:** every variable the code reads, documented, no values.
12. **robots.txt** disallows `/api/`.
13. **Visual audit:** now honours `TEST_BASE_URL`. It had only been passing because a stray server was running on port 8080.
14. **Instant check input:** fixed a CSS bug that collapsed the URL field.

## 4. Test results (all run 2026-12-04)
| Suite | Result |
|---|---|
| `npm test` (full suite against a dev server) | **41/41** |
| `api-submit-lead` | 63/63 |
| `lead-fulfilment` (emails, audit drafts, review flow, Visibility Report) | 43/43 |
| `security-ssrf` (crawler, scoring, instant-check endpoint) | 27/27, including "the internal loopback server received 0 requests" |
| `csp` (real browser, vercel.json headers, 14 pages + tracking accepted + negative control) | 17/17 |
| `quick-check-ui` (loading, escaping, prefill, reload persistence, retry, no-website path) | 12/12 |
| `consent` (nothing loads before Accept) | 9/9 |
| `brevo-webhook` / `calendar-webhook` / `check-bookings` | 19/19 · 17/17 · 4/4 |
| Visual audit (overflow / oversized icons, 3 widths) | none found |
| Production build (`npm run build`) | OK, 67 pages |
| SEO sweep (all built pages) | JSON-LD valid on every page, 1 H1 per page, canonical + og:title on every indexable page, no duplicate titles/descriptions, **0 broken internal links** |
| Vercel preview (`webconvertpro-kl6fjjek4-reno-rise.vercel.app`) | CSP and security headers served. `X-Robots-Tag: noindex` on the preview. Redirects 308. New routes 200. Live instant check scored a real site (92, 11 findings). Metadata URL refused. |
| Production (current, live) | Indexable (no noindex header/meta). robots.txt allows crawling. |

**Not run:** there's no linter or type checker in this project (plain JS, no TypeScript), so none was run. There's no automated accessibility scanner (axe) yet, so accessibility was checked by construction (labels, text status labels, focus styles, reduced motion), not by tool. No real-device testing. PDF tests are N/A (no PDFs).

## 5. Security audit findings
- ✅ **Secrets:** server-side only (Vercel env). Commit diffs scanned for every key value (0 hits). No secrets in client JS.
- ✅ **Endpoint protection:**
  - Forms: origin allow-list, honeypot, per-IP rate limit, submission-id dedup.
  - Webhooks: HMAC-keyed (Brevo) and channel token (Google).
  - Cron: bearer secret.
  - Review page: HMAC-signed 14-day links. GET never sends. Double-send prevented.
- ✅ **Reports can't be enumerated:** drafts are Brevo notes, and the review link needs a valid signature bound to the note ID, the prospect's email and an expiry date. Prospects receive their report by email. There are no public report URLs.
- ✅ **XSS:** all prospect-supplied text is escaped in owner emails and the review page. Only a sanitised first name reaches prospect emails. The instant-check UI escapes all results (tested).
- ✅ **SSRF:** see section 3.1, tested.
- ⚠️ **CSP allows `'unsafe-inline'` scripts:** needed for inline JSON-LD, config and gtag bootstrap. Moving to nonces/hashes is P2.
- ⚠️ **Rate limits are per serverless instance:** they reset on cold start. Good against casual abuse, not against a distributed attack. Vercel's platform protection is the backstop (P1: add Turnstile to forms if spam appears).
- No authentication system or cookies of our own exist. There are no admin routes beyond signed links.

## 6. SEO, accessibility, performance
- **SEO:** see the test results. 16 older pages have meta descriptions over 160 characters (truncated in Google, not an error), listed in the previous report (P2). The sitemap includes all public pages and excludes thank-you pages (`noindex`) and the API. Search Console and Bing verification: add the verification meta tag or DNS TXT record when you create the properties. No credentials were invented.
- **Accessibility:**
  - Forms have labels, required markers, `aria-live` status messages and visible focus.
  - Instant-check results use text labels ("Working", "Worth fixing"), not colour alone.
  - Animations respect `prefers-reduced-motion`.
  - Not tool-audited (P1: run axe/Lighthouse accessibility on the preview).
- **Performance:**
  - Static pages, images lazy-loaded below the fold.
  - The video uses `preload="metadata"` (no autoplay download).
  - No tracking JS loads before consent.
  - Fonts come from Google Fonts with `display=swap`.
  - Not measured with PageSpeed this audit (no API key). P1: run PageSpeed Insights on the preview once deployed.

## 7. Required environment variables (Vercel → Settings → Environment Variables)
Full list with explanations: `.env.example`. Production must have:
| Variable | Status |
|---|---|
| `BREVO_API_KEY`, `CRON_SECRET`, `GOOGLE_CLIENT_ID/SECRET/REFRESH_TOKEN` | ✅ set |
| `PREVIEW_CONFIRMATION_MODE=all` | ✅ set |
| **`LEAD_EMAILS_MODE=on`** | ✅ set by owner 2026-12-04 |
| `PAGESPEED_API_KEY` | ✅ set (Production + Preview) 2026-12-04. **Restrict the key in Google Cloud Console to the PageSpeed Insights API** (it was shared in chat). |
| `GA4_MEASUREMENT_ID` etc. | optional (build-time) |
| `QUICK_CHECK_MODE`, `PAGESPEED_MODE`, `OWNER_EMAIL`, `BOOKING_URL` | optional (defaults fine) |

## 8. Third-party accounts, costs, limits
- **Vercel:** Hobby. **Its terms restrict Hobby to non-commercial use, so move to Pro (~US$20/month) for the business site.**
- **Brevo:** free plan, 300 emails/day shared across transactional and marketing. Watch this once traffic grows. Starter is ~US$9/month.
- **Google Cloud:** Calendar API and PageSpeed (free quota 25k/day). Places API would need billing attached (P2).
- **Make.com:** Core (owner's). Not on the lead path.
- **API cost exposure today:**
  - The instant check calls no paid API.
  - PageSpeed is free and kill-switchable.
  - No AI APIs are used.
  - The worst case is Brevo's daily email cap. Brevo queues or refuses over the cap, and leads are still saved. Spam bursts are limited by rate limits and per-contact dedup.

## 9. Hosting, data and jobs
- **Build:** `npm run build` (Eleventy → `_site/`). Vercel serves `_site` plus `api/*` as Node functions. Crons: `vercel.json`. No start command (static + serverless).
- **Database migrations:** none (no database). Brevo setup is idempotent: `node brevo-setup/setup.mjs` (dry run) → `--apply`. **Never run `--only=workflows`, because it would duplicate workflow #1.**
- **Backups:** Brevo is the system of record. Export contacts periodically (Brevo → Contacts → Export) as the backup. Code is in GitHub. No report data is lost on restart: drafts are Brevo notes, and sent reports are in Brevo's email logs and the prospect's inbox.
- **Background jobs:** the audit draft runs via `waitUntil` after the response, within `maxDuration` = 60 s. If it fails or times out, the owner already has the task email (sent first) and gets a "review by hand" email when the failure is caught. There's no retry queue (P2 if volume grows).
- **Data deletion:** delete the contact in Brevo (removes its notes and deals). Consent withdrawal: `node scripts/withdraw-consent.mjs <email>`.

## 10. DNS and email
- ✅ **Email authentication (verified 2026-12-02):**
  - SPF `include:spf.privateemail.com include:spf.brevo.com ~all`
  - Brevo DKIM ×2
  - DMARC `p=none`
  - Brevo domain authenticated
- ✅ **Sender:** `Levi | WebConvertPro <levi@webconvertpro.com>` (verified sender).
- ✅ **Transactional vs marketing:** confirmations, reports and deliverables are transactional (no marketing consent needed, no promotional CTA in confirmations). Nurture workflows are consent-gated and inactive except #1.
- **Email delivery truthfulness:** the success messages say an email will arrive, which is only true with `LEAD_EMAILS_MODE=on`. Hence the launch blocker. Send failures are logged (`confirmation: send_failed_*`) and the dedup mark is cleared so a retry works. The lead is never lost.
- P2: move DMARC to `p=quarantine` after a few weeks of clean reports.

## 11. Monitoring
- **`GET /api/health`** with `Authorization: Bearer $CRON_SECRET`: configuration, switches and a live Brevo check. Returns 503 with a `problems` list when something's wrong. Point an uptime monitor at the public `/api/health` (it returns 200 when up).
- **Logs:** structured JSON per request, with no names, emails, phone numbers or full URLs. Watch for:
  - `confirmation: send_failed_*`
  - `task: failed_*`
  - `audit_error`
  - `job: "brevo-webhook"` outcomes with `error_*`
  - `check-bookings` `watch.error`

  Vercel Hobby keeps logs ~1 hour, so Pro or a log drain is needed for history (P1).
- **Brevo:** Transactional → Logs shows every email's delivered/bounced status.

## 12. Legal and business items needing your verification
1. **Privacy policy:** rewritten to match the system. **Have it reviewed** (retention wording, cross-border disclosure, PIPEDA/CASL specifics). Technical controls exist, but that doesn't make the site legally compliant.
2. **Terms:** `/terms/` is a TEMPORARY page (owner request). Replace it with lawyer-reviewed terms.
3. **Turnaround promises:** ✅ confirmed by the owner 2026-12-04.
4. **Quebec (Law 25):** if you target Quebec businesses, the cookie banner pattern (opt-in) is in place, but disclosures and a privacy officer designation need review.

## 13. Remaining issues, prioritised
- **P0, launch blocker:** none remaining. `LEAD_EMAILS_MODE` is set. Deploy needs the owner's explicit go-ahead.
- **P1, before or soon after launch:**
  - Move to Vercel Pro (terms + log retention).
  - Legal review of the privacy page.
  - Run Lighthouse/axe on the preview.
  - Restrict the PageSpeed API key to the PageSpeed Insights API in Google Cloud Console.
  - Add Turnstile to forms if spam appears.
  - Decide on the nav (Locations top-level) when ready.
  - Replace the temporary terms.
- **P2:**
  - Google Places (automated GBP/competitor sections, behind a feature flag and a spend cap).
  - PDF export of the reviewed report.
  - Persistent rate limits (Vercel KV/Upstash).
  - Sentry.
  - Nonce-based CSP.
  - Shorten the 16 long meta descriptions.
  - Blog categories.
  - DMARC quarantine.
- **P3:** report dashboard, historical tracking, flooring/home-improvement trade pages.

## 14. Deployment instructions
1. ✅ Done: `LEAD_EMAILS_MODE=on` and `PAGESPEED_API_KEY` are set in Vercel Production.
2. Approve, then `git push origin main`. Vercel builds and deploys production automatically (about 1 minute).
3. Run the smoke tests below.

## 15. Rollback
- **Fastest:** Vercel → Deployments → previous production deployment → "Promote to Production" (instant, no rebuild).
- **Feature-level, no redeploy of code:** set `LEAD_EMAILS_MODE=off`, `QUICK_CHECK_MODE=off` or `PAGESPEED_MODE=off`, then redeploy to apply. With `LEAD_EMAILS_MODE=off`, also roll back the success messages (previous deployment), so they don't promise emails.
- **Code:** `git revert <commit>` and push. SEO redirects live in `vercel.json` and are preserved across all of these.

## 16. Post-deployment smoke tests (use addresses on your own domain, e.g. `levi+smoke@webconvertpro.com`)
1. `curl -sI https://webconvertpro.com/`: 200. CSP header present. **No** `X-Robots-Tag: noindex`.
2. `curl https://webconvertpro.com/api/health` → `{"ok":true}`. With the bearer secret, the `problems` list is empty.
3. `/free-visibility-assessment/` → 308 to `/free-visibility-report/`.
4. On `/free-visibility-report/`, run the instant check on `webconvertpro.com`. A score and findings appear.
5. Submit the Visibility Report form with a test address and a website:
   - the confirmation (template 86) arrives
   - the owner task arrives immediately
   - the "Audit draft ready" email follows
   - open the review link, send to yourself, and check the report email shows the score and CTAs
6. Submit the homepage form, the contact form and the Playbook form. Each sends the right email.
7. Delete the test contacts, deals and notes in Brevo.

## 17. Production deployment record (2026-12-04)
- **Deployed** on owner instruction: `7f8ec5f..00d4715`.
- **Found and fixed during smoke tests:** an unanchored `locations/` rule in `.vercelignore` excluded `src/locations/` from uploads, so `/locations/` and the city pages returned 404 in production. Rules are now root-anchored, with a regression test (`scripts/tests/deploy-ignore.test.mjs`, 3/3).
- **Pre-deploy:** full suite 41/41. The ignore-rule test was added and run separately afterwards.
- **Production smoke tests, all passed:**
  - All 90 sitemap URLs return 200.
  - Old assessment and preview URLs 308-redirect.
  - CSP is served and the site is indexable.
  - `/api/health` reports no problems.
  - The instant check works, and the cloud metadata address is blocked.
  - Unauthenticated webhook, cron and review requests get 401.
  - The booking cron ran and renewed the push channel.
  - A live Visibility Report lead got template 86, an owner task and an audit draft (13 findings, PageSpeed measured).
  - A contact-form lead got template 70, and a Playbook lead got template 82.
  - All test contacts, deals and notes were deleted.
