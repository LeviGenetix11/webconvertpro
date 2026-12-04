# WebConvertPro automation architecture

Last updated 2026-12-04. This is the map of the whole system: what runs where, what's automated, what needs a person, and what's planned. The rule throughout: **direct APIs from our own Vercel functions for anything on the lead path** (free, fast, testable, versioned in git); **Make.com only where it saves real build effort** (Notion, social publishing, AI content steps), kept off the critical path so a Make outage never loses a lead.

```
Website form ──POST JSON──▶ /api/submit-lead ──▶ Brevo contact + lists + deal
                               │  ├─▶ automatic email to prospect (lib/lead-emails.js, Brevo transactional)
                               │  ├─▶ owner task email (what was asked, by when, every detail)
                               │  └─▶ website audit: automated draft ─▶ Brevo note ─▶ owner reviews /api/review ─▶ report sent
Google Calendar booking ─push─▶ /api/calendar-webhook ─▶ Brevo (booked, Consultation Leads) ─▶ "what to expect" email
                       (daily) /api/check-bookings ─▶ backstop sync + push-channel renewal
Brevo unsubscribe/spam/edits ─▶ /api/brevo-webhook ─▶ consent withdrawn, opted-in lists removed (workflow exits)
Brevo workflows #1–#8 ─▶ consent-gated nurture sequences (only #1 active)
Make.com (planned) ─▶ Notion content HQ, social publishing, AI drafting — reads/writes, never on the lead path
```

## 1. Lead capture and automatic emails (live)
| Form | Prospect gets immediately | Then | Who does the work |
|---|---|---|---|
| Free website preview (hero, contact, service pages, city pages, VSL) | Confirmation (tpl 70) | Preview link within 1 business day | You build the preview (owner task email) |
| Website audit | Confirmation (76) | Audit within 1 business day | **Automated draft**, you review and press Send |
| Local SEO audit / GBP review | Confirmation (77) | Scorecard within 1 business day | You (owner task) |
| Directory scan | Confirmation (78) | Results within 2 business days | You (owner task) |
| Competitor analysis | Confirmation (79) | Comparison within 1 business day | You (owner task) |
| Branding preview | Confirmation (80), asks for logo by reply | Brand preview within 2 business days | You (owner task) |
| Digital growth assessment | Confirmation (81) | Assessment within 3 business days | You (owner task) |
| Growth Playbook | **The Playbook itself** (82, download link) | — | Fully automatic |
| Website Opportunity Calculator | **Their results** (83, recomputed server-side) | — | Fully automatic |
| Missed Call Calculator | **Their results** (84, recomputed server-side) | — | Fully automatic |
| Consultation booking | Google's own confirmation + invite, plus our "what to expect" (85) | — | Fully automatic |

All emails share one brand envelope (`lib/email-brand.js`), sender "Levi \| WebConvertPro", and go regardless of marketing consent (they're the thing the person asked for). Safety: only a sanitised first name is ever echoed into a prospect email; calculator numbers are recomputed, not copied; every send is de-duplicated on the contact. Switches: `PREVIEW_CONFIRMATION_MODE=all`, `LEAD_EMAILS_MODE=on`.

## 2. Automated fulfilment: what can and can't be automated (Phase 3)
| Task | Status | Data source | Human approval |
|---|---|---|---|
| Website technical audit (HTTPS, mobile viewport, title, description, H1, tap-to-call, LocalBusiness schema, noindex, alt text, link preview) | ✅ **Built** | The prospect's real homepage HTML | **Yes**: review page before send |
| Page performance (mobile speed, LCP, SEO and accessibility scores) | ✅ Built, **needs `PAGESPEED_API_KEY`** (free) | Google PageSpeed Insights | Included in the same review |
| Mobile responsiveness | ✅ Viewport check built. Full rendering check comes with PageSpeed. | Same | Same |
| SEO metadata | ✅ Built (part of the audit) | Same | Same |
| Local SEO / GBP assessment | 🟡 Designed, not built | Google Places API (New): rating, review count, categories, hours, photos for the business **and** the top results for "[trade] in [city]" | Yes |
| Competitor research | 🟡 Designed, not built | Same Places text search + each competitor's homepage through the same HTML audit | Yes |
| Directory checks | 🔴 Manual | No free, reliable API covers 30+ directories (Yext/BrightLocal are paid). Places covers Google only. | — |
| Homepage preview generation | 🟡 Possible, needs AI API spend approval | Claude/OpenAI API generating copy into an existing template, with the prospect's business, trade and city | **Always** (it's the product) |
| Branding recommendations | 🔴 Mostly manual | AI can draft palette and wording notes. Visual concepts need a designer or image tools. | Always |
| Personalised growth report | 🟡 Assemble from the audit + Places + AI summary | Above sources | Always |
| Proposal generation | 🟡 Designed | Pricing from `content/brand/offers-and-pricing.md` + deal data → Claude Docs/PDF | Always (money and legal copy) |

**Never automated:** anything that states a ranking, traffic number, revenue figure or competitor metric we didn't measure. The audit reports "not measured" rather than estimating.

**Review process (built):** the draft is saved as a **Brevo CRM note** on the contact, so it's visible in Brevo with no new storage service. The owner email carries a signed link that expires after 14 days. The review page shows every finding with a checkbox and has a personal-note box. GET never sends, so email link scanners can't trigger it. POST stamps the note `[SENT …]` first, so a draft can't go out twice.

**Next fulfilment steps, in order of value:**
1. `PAGESPEED_API_KEY`: speed figures in every audit. Free.
2. Places API: an automated local/GBP scorecard and competitor comparison, through the same draft-review-send flow. Needs billing attached in Google Cloud, but normal volume stays in the free tier.
3. AI homepage-preview draft. Needs an API key and a spend cap you set.

## 3. Make.com integration plan (Phase 4)
Principles: keep the lead path off Make. Each scenario is triggered by a webhook or schedule rather than polling, because polling burns operations. Every scenario writes a run log to Notion. Duplicates are prevented with an idempotency key (contact email + kind, or Notion page ID).

| Scenario | Trigger | Steps | Ops/run (est.) | Why Make, not code |
|---|---|---|---|---|
| A. Lead → Notion CRM mirror | Webhook from `/api/submit-lead` (planned, fire-and-forget after the response) | Upsert a Notion "Leads" page by email | 2–3 | Notion UI is where you work. Make's Notion module saves building OAuth. |
| B. Owner task → Notion task | Same webhook | Create a "Fulfilment" task with a due date (from the promised turnaround) | 2 | Same |
| C. Content idea generator | Daily schedule | AI (your OpenAI/Claude key) → 3 ideas → Notion "Ideas" | 4–5 | AI + Notion in one place |
| D. Script + Grok prompt + captions | Notion status "Approved idea" (Make watch, 15-minute polling) | AI → script, Grok video prompt, per-platform captions → Notion | 5–6 | Same |
| E. Publish approved post | Notion status "Ready to post" + date | Facebook Pages / Instagram for Business / LinkedIn modules → mark posted | 3–4 per platform | Make's official social connections |
| F. Weekly report | Weekly schedule | GA4 Data API + Brevo stats → Notion report page + email | 6–8 | Aggregation |

At about 20 leads, 30 ideas and 12 posts a month, A–F use roughly 700–900 operations a month, well inside Core's 10,000. Errors: each scenario gets an error-handler route that logs to the Notion "Automation log" and emails you. Retries use Make's built-in "break" directive (3 attempts, exponential). **Blocker carried over:** Make's API can't read a module's schema until it has been placed once in the editor. So for each new module type, place it once by hand and I'll build the rest through the API.

Google Calendar and Brevo stay as direct integrations (already live and tested). GA4 reporting goes through the GA4 Data API from Make scenario F.

## 4. Content marketing system (Phase 5)
**Notion databases** (Notion is the single place you work):
- **Ideas**: title, pillar (from `content/social/content-pillars.md`), platform(s), status (New → Approved → Scripted → Rejected), source (AI/you), date.
- **Content**: relation to Idea; script; Grok video prompt; ElevenLabs voiceover text; captions per platform (IG, FB, TikTok, LinkedIn, YouTube Shorts); hashtags; status (Draft → Needs approval → Approved → Video in production → Ready to post → Posted); scheduled date; campaign; UTM link (auto-built: `?utm_source=<platform>&utm_medium=social&utm_campaign=<campaign>`).
- **Assets**: video/voiceover/thumbnail files or Drive links, relation to Content, version, approved?
- **Campaigns**: name, goal, dates, budget, UTM campaign key, results (filled by scenario F).
- **Automation log**: scenario, run time, status, error.

**Pipeline and what's automatable:**
| Step | Tool | Automated? |
|---|---|---|
| Daily ideas | Make scenario C + AI API | ✅ via API |
| Scripts, Grok prompts, captions | Make scenario D + AI API | ✅ via API, you approve in Notion |
| Video generation | Grok | 🔴 **Manual**: no official public Grok video API to rely on. You paste the prompt. |
| Voiceover | ElevenLabs | ✅ Possible (official API, Make module), billed on your ElevenLabs plan |
| Editing | CapCut | 🔴 **Manual**: no public API |
| Asset upload | Google Drive (already connected in Make) | Manual drop into a folder. Make links it to the Content page. |
| Approval | Notion status field | Manual (by design) |
| Scheduling and publishing | Make scenario E: Facebook Pages, Instagram for Business, LinkedIn, YouTube | ✅ **if** Make's built-in connections authorise for your accounts. Make normally connects through its own approved Meta app. Test by creating the connection in Make. If it connects, no Meta App Review is needed. |
| TikTok posting | — | 🔴 **Manual** (Content Posting API requires an audit) |
| Campaign tracking | UTM links + GA4 + Brevo `UTM_*` attributes | ✅ (attribution already captured on every lead) |
| Performance reporting | Make scenario F | ✅ once GA4 is live |

## 5. Analytics and attribution (Phase 6, built)
- **Consent first:** no tracking script loads until the visitor clicks Accept (`assets/js/consent.js`). Google Consent Mode v2 starts denied. The choice is remembered, and the "Cookie settings" link reopens the banner. With no IDs set, none of this renders.
- **IDs come from Vercel env vars** (set them, then redeploy): `GA4_MEASUREMENT_ID`, `GOOGLE_ADS_ID`, `GOOGLE_ADS_CONVERSION_LABEL`, `META_PIXEL_ID`, `TIKTOK_PIXEL_ID`. They're validated at build time, so a malformed ID is ignored, never injected.
- **Already wired events:** `form_start`, `form_submit`, `form_error`, `preview_requested`, `audit_requested`, `resource_download`, `appointment_booked` (calendar link click), `cta_click`, Meta `Lead`, TikTok `SubmitForm`. Google Ads conversions fire on the four key events when an Ads ID and label are set.
- **Attribution:** first-touch and last-touch UTMs, referrer and landing page are stored on every Brevo contact (`UTM_*`, `LANDING_PAGE`, `LEAD_SOURCE`, `FORM_TYPE`).
- **Planned:** server-side "customer won" conversion via GA4 Measurement Protocol when `CUSTOMER_STATUS=active_customer` (needs `GA4_API_SECRET`). Offline conversion import for Google Ads.

## 6. Environment variables (Vercel → Settings → Environment Variables)
| Var | Purpose | Status |
|---|---|---|
| `BREVO_API_KEY` | Brevo API | ✅ set |
| `CRON_SECRET` | Cron auth; also signs webhook keys, push channel and review links | ✅ set |
| `GOOGLE_CLIENT_ID` / `_SECRET` / `_REFRESH_TOKEN` | Calendar sync | ✅ set |
| `PREVIEW_CONFIRMATION_MODE` | `all` | ✅ set (production) |
| `LEAD_EMAILS_MODE` | `on` enables the other emails + owner tasks + audit drafts | set at go-live |
| `OWNER_EMAIL` | Where owner tasks go (default levi@webconvertpro.com) | optional |
| `PAGESPEED_API_KEY` | Speed figures in audits | **needed** (free) |
| `GA4_MEASUREMENT_ID`, `GOOGLE_ADS_ID`, `GOOGLE_ADS_CONVERSION_LABEL`, `META_PIXEL_ID`, `TIKTOK_PIXEL_ID` | Tracking | **needed** when you're ready |
| `GOOGLE_PLACES_API_KEY` | Planned local/competitor automation | later |
| `MAKE_WEBHOOK_URL` | Fallback only (when Brevo key unset); planned Make mirror webhook gets its own var | — |

## 7. Recurring costs (estimate, CAD)
| Service | Plan | Monthly |
|---|---|---|
| Vercel | **Hobby (free) is for non-commercial use under Vercel's terms.** A business site should be on Pro. | $0 now, **~$28 (US$20) on Pro** |
| Brevo | Free: 300 emails/day across marketing + transactional | $0 (Starter ~$12 if daily volume grows) |
| Make.com | Core (you have it) | ~$15 (US$10.59) |
| Google PageSpeed, Calendar, GA4 | Free | $0 |
| Google Places (planned) | Usage-based, free tier covers expected volume | ~$0 |
| AI API for content/preview drafts (planned) | Usage-based | ~$5–20 at this volume, behind a cap you set |
| Notion | Free or Plus | $0–14 |
| ElevenLabs / Grok / CapCut / ChatGPT | Your existing plans | unchanged |
| Domain + Private Email (Namecheap) | Existing | unchanged |
