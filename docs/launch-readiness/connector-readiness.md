# Connector readiness audit

Last updated 2026-12-02. Read-only audit — inspects which env vars/credentials already exist
(by name only, no values) and documents exactly what's needed to connect everything the Make.com
automation program (Steps 2-8 of the current mega-prompt) depends on. Nothing in this file required
exposing a secret, creating an account, or enabling billing — every action below is yours to take.

## Status legend
✅ Already connected · 🟢 Zero blockers, self-serve, minutes · 🟡 Self-serve but needs an external
dashboard step first (review wait, form, consent screen change) · ⛔ Genuinely gated (manual review,
days to weeks, not guaranteed)

| # | Service | Status | Notes |
|---|---|---|---|
| 1 | Make.com | ✅ | Core plan already active, API token connected and verified (`MAKE_API_TOKEN`). |
| 2 | Brevo | ✅ | Fully wired (`BREVO_API_KEY`). Contacts/lists/deals live; workflow creation blocked by Brevo's own `503`, unrelated to this audit. |
| 3 | Google Calendar | ✅ | OAuth working (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN`), scope is `calendar` only. Consent screen is in **Testing** mode — see note below, this affects #4-6 and #9 too. |
| 4 | PageSpeed Insights | 🟢 | Public API key, no OAuth, no billing required for normal volume. |
| 5 | Google Places | 🟢 | Public API key, but the Cloud project needs a billing account attached (free tier covers normal use; you're not charged unless you exceed it). |
| 6 | Google Drive | 🟢 | Reuses the existing OAuth client — see "Reusing the existing Google Cloud project" below. |
| 7 | Google Sheets | 🟢 | Same as Drive — reuses the existing OAuth client. |
| 8 | Notion | 🟢 | Self-serve internal integration, no review, no approval queue. |
| 9 | Google Search Console | 🟡 | Reuses the existing OAuth client, but Search Console data scopes expire weekly while the consent screen is in Testing mode (see note below). |
| 10 | Google Analytics (GA4) | 🟡 | Same OAuth-client reuse, same Testing-mode caveat, plus the Google account needs Viewer role explicitly granted on the GA4 property itself (Admin → Property access management). |
| 11 | YouTube (read-only / publish metadata) | 🟡 | Same OAuth-client reuse. Uploading video needs the `youtube.upload` scope added to the consent screen and a fresh authorization. |
| 12 | OpenAI API | 🟡 | Self-serve, but billing (a payment method) must be added before a key will work for real calls. |
| 13 | Claude API (api.anthropic.com, for Make.com scenarios) | 🟡 | Self-serve at platform.claude.com, prepaid credits — add a payment method before relying on it. Distinct from this Claude Code session/subscription. |
| 14 | Google Cloud billing / $300 promo credit | 🟡 | Needs a payment method to activate the trial itself (Google's requirement, not optional) — **do not enable this without telling me first**, since it attaches a card to the account even though nothing is charged during the trial. |
| 15 | Facebook Page publishing | ⛔ | Needs Meta App Review + Business Verification for Advanced Access. Forum reports put Business Verification review at 10+ days in 2026, not a fixed SLA. |
| 16 | Instagram publishing | ⛔ | Same Meta app/Business Verification as Facebook, plus its own App Review step for Instagram-specific publishing permissions. |
| 17 | LinkedIn (organic company-page posting) | ⛔ | Routed through LinkedIn's Community Management API, not the ads-oriented Marketing Developer Platform. Requires a privacy policy, a screen recording of the integration, and LinkedIn's discretionary review — one historical FAQ even described a key permission as closed to new applicants, so confirm current acceptance on the Developer Portal before counting on this. |
| 18 | TikTok Content Posting API | ⛔ | Two-stage approval: an initial product-add form, then an audit before posts are visible to anyone but you. Before audit, max 5 creators/24h and accounts must be private. URL ownership verification required before submitting for review. Timeline: "several days to two weeks," not guaranteed. |
| 19 | Google Business Profile API | ⛔ | The old self-serve "Basic Access" form is closed. Access now goes through Google's GBP API contact form, needs a stated business reason, ~14-day review, and even after approval the Reviews endpoint may sit behind a *separate* allowlist Google doesn't document publicly. Budget for this taking the longest of anything on this list. |

## Reusing the existing Google Cloud project (saves you creating a second one)

Make.com's own docs confirm you can reuse **one** Google Cloud OAuth client (Client ID + Secret)
across every Google connection Make supports — Drive, Sheets, Search Console, Analytics, YouTube —
as long as each API is individually enabled on that same project. You already have this project
(created for Phase 8's Calendar integration) and its Client ID/Secret are already in Vercel, so
Drive/Sheets/Search Console/Analytics/YouTube do **not** need a second project or a second app
registration — just:
1. In Google Cloud Console → APIs & Services → Library, enable each new API (Drive API, Sheets API,
   Search Console API, Analytics Data API + Admin API, YouTube Data API v3).
2. In OAuth consent screen → Data access, add that API's scope (see table below).
3. Paste the *same* existing Client ID/Secret into Make's connection screen for that app — Make's
   help docs confirm this works, you don't re-create credentials per app.

**One real caveat, found directly in Make's own help docs**: while the OAuth consent screen stays in
**Testing** mode (which is where Phase 8 left it, deliberately, to skip Google's verification
review), Google expires the granted scope weekly, so Make's connection would need re-authorizing
every 7 days. Moving the consent screen to **In production** avoids that. For an internal single-user
tool like this, publishing to production does **not** require Google's full verification review
*unless* you request a "restricted" scope (Drive/Sheets full access are restricted scopes — Calendar
alone was not). This is a real decision point, not a formality — flag it back to me before I touch
the consent screen, since it changes what warning your own Google sign-in shows.

| API | Scope needed | Restricted scope (review required to publish)? |
|---|---|---|
| Drive | `https://www.googleapis.com/auth/drive` (or `.file` for narrower, non-restricted access) | `drive` full scope: yes. `drive.file` (only files the app creates): no. |
| Sheets | `https://www.googleapis.com/auth/spreadsheets` | Yes |
| Search Console | `https://www.googleapis.com/auth/webmasters.readonly` | No |
| Analytics (GA4) | `https://www.googleapis.com/auth/analytics.readonly` | No |
| YouTube upload | `https://www.googleapis.com/auth/youtube.upload` | Yes |

Practical recommendation: request `drive.file` instead of full `drive` scope unless you specifically
need the automation to read files it didn't create itself — it avoids Google's review entirely for
that one scope.

## Per-service setup detail

### Make.com ✅
Already on Core. No action needed — Step 4 (scenario building) can proceed once the connectors below
are ready. Core plan specifics (confirm current numbers at [make.com/en/pricing](https://make.com/en/pricing)
before relying on them): 10,000 operations/month base, unlimited active scenarios, 1-minute minimum
scheduling interval, full Make API access (already in use via `MAKE_API_TOKEN`).

### Notion 🟢 — zero blockers
- **Setup URL:** [notion.com/my-integrations](https://notion.com/my-integrations) → "+ New integration."
- **Credentials:** one API token (internal integration, scoped to your workspace only).
- **Env var:** `NOTION_API_KEY`.
- **Permissions:** choose read/write/comment capabilities on the integration itself when you create it.
- **Manual step you must do, that no automation can do for you:** after creating each database/page
  in Notion, you must explicitly **share** it with the integration (Notion's own permission model —
  the integration sees nothing until you add it to a page, even with a valid token).
- **Make.com native connection:** yes, Make has a built-in Notion app that uses OAuth directly against
  Notion's own consent screen — you don't need to hand Make the API key manually if you connect via
  Make's module instead of our own code.
- **Billing:** free.

### Google Drive 🟢 / Google Sheets 🟢
- **Setup:** see "Reusing the existing Google Cloud project" above — no new account or project.
- **Credentials:** existing `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, re-authorized with the added scope.
- **Make.com native connection:** Make's own help docs state Drive and Sheets specifically require
  *your own* OAuth client pasted into Make (not Make's shared/generic Google app) — so the existing
  client is exactly what's needed, this isn't extra work created by not using Make's default.
- **Billing:** free at normal volume.

### Google Search Console 🟡
- **Setup:** enable "Google Search Console API" in the existing Cloud project, add the
  `webmasters.readonly` scope to the consent screen.
- **Credentials:** existing Client ID/Secret.
- **Manual step:** the Google account that authorizes must already be a verified owner/user on the
  `webconvertpro.com` property in Search Console itself (separate from Cloud Console permissions).
- **Env var:** no new one needed, reuses `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REFRESH_TOKEN`
  (a second refresh token may be needed if Make's connection is kept separate from the booking script's).
- **Billing:** free.

### Google Analytics (GA4) 🟡
- **Setup:** enable "Google Analytics Data API" (and "Google Analytics Admin API" if the scenario
  needs to list/identify properties, not just pull report rows) in the existing Cloud project.
- **Manual step:** in GA4 itself, **Admin → Property access management**, add the authorizing Google
  account with at least Viewer role on the `webconvertpro.com` property. This is a GA4-side permission,
  not a Cloud Console one — easy to skip and then wonder why no properties show up.
- **Scope:** `analytics.readonly`.
- **Billing:** free.

### YouTube Data API 🟡
- **Setup:** enable "YouTube Data API v3" in the existing Cloud project.
- **Read-only actions** (list videos, stats) only need a simple API key, no OAuth, no scope.
- **Uploading a video** needs OAuth with the `youtube.upload` scope (this is the one GA/Drive/Sheets-
  style scope that's "restricted," per the table above) — plan for the consent-screen production
  decision before this is usable for publishing.
- **Quota:** 10,000 units/day by default; a `videos.insert` call costs 100 units (confirm the exact
  number in your own project's Quotas page — sources disagreed between 1 and 100 units per upload).

### PageSpeed Insights 🟢
- **Setup URL:** Google Cloud Console → APIs & Services → Library → enable "PageSpeed Insights API,"
  then Credentials → Create API key.
- **Credentials:** a single public API key (no OAuth, no user consent).
- **Env var:** `PAGESPEED_API_KEY`.
- **Billing:** none required; 25,000 requests/day free quota (restrict the key to just this API once created).

### Google Places 🟢 (needs billing attached, but normal use is free)
- **Setup URL:** Google Cloud Console → enable "Places API (New)" → Credentials → Create API key.
- **Credentials:** API key, restrict to Places API.
- **Env var:** `GOOGLE_PLACES_API_KEY`.
- **Billing:** a billing account must be attached to the Cloud project before the API activates, even
  though normal volume stays inside the free monthly tier. This is a Google policy requirement for
  this specific API, not something we're choosing — flag before attaching a card.

### Google Cloud $300 promo credit 🟡 — do not activate without telling me
- **What it actually covers:** usage on products in the Free Trial program, plus Free Tier overages;
  it explicitly does **not** cover Gemini API/AI Studio usage, GPU add-ons, or Marketplace purchases.
- **Requires:** a payment method on file (a Free Trial billing account is created from it, but you
  are not charged while on the $300/90-day trial — charges only start if you explicitly upgrade to a
  paid billing account after).
- **Eligibility:** only available if you've never been a paying Google Cloud/Maps Platform/Firebase
  customer before.
- Given Places (above) already requires attaching billing, the $300 credit is worth claiming when you
  do that step — but it's still a manual action in the Google Cloud Console (Billing → Free Trial),
  not something I can trigger via API, and I won't attach a card on your behalf.

### OpenAI API 🟡
- **Setup URL:** [platform.openai.com](https://platform.openai.com) → API keys → Create new secret key.
- **Manual step:** add a payment method under Billing *before* the key will serve real requests — it's
  pay-per-use, entirely separate from any ChatGPT subscription.
- **Env var:** `OPENAI_API_KEY`.
- **Make.com native connection:** yes, Make has a built-in OpenAI module — just paste the key into Make's
  connection screen, no custom app needed.

### Claude API (for Make.com scenarios) 🟡
- **Setup URL:** [platform.claude.com](https://platform.claude.com) → Settings → API keys.
- **Manual step:** add a payment method / prepaid credits before real calls succeed.
- **Env var:** `ANTHROPIC_API_KEY`.
- **Note:** this is a separate Anthropic Console account/billing relationship from this Claude Code
  session — using it in Make.com scenarios costs real money per API call, unrelated to your Claude
  Code usage.
- **Make.com native connection:** yes, Make has a built-in Anthropic/Claude module.

### Facebook Page publishing ⛔
- **Setup URL:** [developers.facebook.com](https://developers.facebook.com) → create an app → add the
  Instagram/Facebook product.
- **Required:** Meta Business Verification (document-based, reviewed by Meta) **and** a separate App
  Review for each publishing permission requested (e.g. `pages_manage_posts`).
- **Timeline:** not guaranteed — recent developer-forum reports describe Business Verification sitting
  in review 10+ days in 2026.
- **Env var (once approved):** `FACEBOOK_PAGE_ACCESS_TOKEN`.
- **Make.com native connection:** Make has a built-in Facebook Pages module, but it still requires your
  own verified Meta app behind it for publishing permissions at this scale — the module doesn't bypass
  Meta's review.

### Instagram publishing ⛔
Same Meta app/Business Verification as Facebook (they share one app), plus Instagram-specific
publishing permissions go through their own App Review step on top. Budget for this as the slower of
the two, not a quick add-on once Facebook is approved.
- **Env var:** `INSTAGRAM_ACCESS_TOKEN` (or reuse `FACEBOOK_PAGE_ACCESS_TOKEN` if using the unified
  Graph API token — confirm which your chosen Make.com module expects).

### LinkedIn organic posting ⛔
- **Setup URL:** [developer.linkedin.com](https://developer.linkedin.com) → create an app → add
  Community Management API (not Marketing Developer Platform, which is ads-focused).
- **Required:** a privacy policy URL, a screen recording demonstrating the integration, and discretionary
  review by LinkedIn — one LinkedIn FAQ previously described a key read permission as closed to new
  applicants entirely, so confirm current acceptance before relying on this for the content calendar.
- **Env var:** `LINKEDIN_ACCESS_TOKEN`.

### TikTok Content Posting API ⛔
- **Setup URL:** [developers.tiktok.com](https://developers.tiktok.com) → register an app → add
  Content Posting API, request the `video.upload` scope.
- **Required before review:** verify ownership of any URL your app references, keep unaudited test
  accounts private (max 5 creators/24h while unaudited).
- **Timeline:** TikTok's own FAQ says "several days to two weeks" for the audit.
- **Env var:** `TIKTOK_ACCESS_TOKEN`.

### Google Business Profile API ⛔ — the hardest one on this list
- **Setup URL:** apply via Google's [GBP API contact form](https://support.google.com/business/contact/api_default)
  (the old self-serve "Basic Access" form is closed).
- **Required:** a Google Cloud project, a stated valid business reason for access, and Google's review
  (~14 days per their own FAQ, though real-world reports vary).
- **Known gap:** even after Basic Access approval, the Reviews endpoint has been reported by other
  developers as sitting behind a *separate*, undocumented allowlist — don't assume review-monitoring
  automation (mega-prompt scenario #4) is unblocked the moment Basic Access is granted; it may need a
  second, unpublished approval.
- **Env var (once approved):** reuses the existing Google OAuth client, scope `business.manage`.

## What's ready to build on right now, with zero external dependency
Make.com (✅), Brevo (✅), Google Calendar (✅), Notion (🟢, minutes), PageSpeed Insights (🟢,
minutes), Google Drive/Sheets (🟢, reuses existing OAuth client — just enable 2 APIs + re-auth).

## What needs you to do something first, but isn't gated
Google Places (attach billing — flagging for your approval), Google Search Console/Analytics/YouTube
(enable APIs + possibly move consent screen to production — flagging the scope decision for your
approval), OpenAI/Claude APIs (add payment methods yourself, I won't touch billing).

## What's genuinely slow/gated and shouldn't block the rest of the plan
Facebook, Instagram, LinkedIn, TikTok (all require external review processes measured in days to
weeks, with no guaranteed approval), Google Business Profile API (slowest of all, ~2+ weeks, with a
possible second undocumented allowlist for review data specifically). Recommend treating Make.com
scenarios #10-14 (social publishing) and #4 (GBP review monitoring) from the mega-prompt as the last
things built, sequenced after everything else, since they're blocked on the longest external
timelines regardless of how fast the rest of the work goes.
