# Used keywords

Every primary keyword that already has a page. The `/blog` and `/service` skills check this file before picking a new keyword and append to it after publishing. Keep it in sync with `keyword-map.md` — this file is the "is it taken?" check; `keyword-map.md` is the full plan.

## Active primaries

### digital marketing for contractors
- **Page:** `/`
- **Type:** Home page
- **Secondaries:** SEO for contractors, digital marketing for home improvement businesses, local business visibility
- **Note:** changed 2026-12-04 from "web design for home services businesses GTA" for the repositioning (`content/brand/brand.md`). Unverified theme from the owner brief, not Semrush-checked. Web design terms now live on `/web-design/`.
- **Note:** renamed from "web design for service businesses GTA" on 2026-11-22 — the site's niche was clarified to home services (home improvement) specifically, not service businesses generally.

### fast website for small business
- **Page:** `/starter/` (renamed from `/website-in-a-day/` on 2026-10-29, redirect in `netlify.toml`)
- **Type:** Service page
- **Secondaries:** quick small business website, website live in 24 hours

### small business web design
- **Page:** `/web-design/`
- **Type:** Service page
- **Secondaries:** custom website design, website redesign services

### google business profile management
- **Page:** `/google-business-profile/`
- **Type:** Service page
- **Secondaries:** google maps ranking, google business profile optimization ("local SEO services" moved to `/local-seo/` on 2026-12-04)

### social media content for small business
- **Page:** `/social-media/`
- **Type:** Service page
- **Secondaries:** organic content creation, social media for contractors

### web design services (hub)
- **Page:** `/services/`
- **Type:** Service index / hub page

### website design service areas GTA (hub)
- **Page:** `/locations/`
- **Type:** Location index / hub page

### how much does a business website cost
- **Page:** `/blog/how-much-does-a-business-website-cost-ontario/`
- **Type:** Blog post
- **Secondaries:** website cost Ontario, small business website price

### contractor website design
- **Page:** `/blog/what-to-put-on-a-contractor-website-homepage/`
- **Type:** Blog post
- **Secondaries:** contractor website examples, trades website

### how to improve website conversion rate
- **Page:** `/blog/how-to-improve-website-conversion-rate/`
- **Type:** Blog post
- **Secondaries:** website not generating leads what to do (from keyword-map.md pool), how to increase website leads (invented), why is my website not converting (invented), landing page conversion rate optimization (invented), website conversion rate benchmark (invented)
- **Source:** no `keywords.csv` exists in this project (only in the unrelated `SEO_brief/` demo project); picked from `content/seo/keyword-map.md`'s keyword pool. Volume/difficulty in that file are unverified estimates — Semrush had no API units available at time of writing.

### web design ajax
- **Page:** `/web-design-ajax/`
- **Type:** Service page (city) — built from the homepage template per the user's request, not the `/web-design/` service-page template
- **Secondaries:** website designer ajax (invented), ajax web design company (invented), web design company near me ajax (invented), custom website ajax ontario (invented)
- **Source:** no `Service-keywords.csv` exists in this project (only `SEO_brief/Service-keywords.csv`, which belongs to the unrelated plumbing demo project and was not used). Picked from `content/seo/keyword-map.md` → "Local city pages" / keyword pool. Volume (50) and difficulty (Low) are unverified estimates.

### how long does local seo take to work
- **Page:** `/blog/how-long-does-local-seo-take-to-work/`
- **Type:** Blog post
- **Secondaries:** local seo timeline, how long does seo take for a new website, when will my google business profile start ranking, local seo results timeline
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 90/mo, keyword difficulty 17, informational intent. Not yet in `keyword-map.md`'s pool — added below.

### how much does local seo cost
- **Page:** `/blog/how-much-does-local-seo-cost/`
- **Type:** Blog post
- **Secondaries:** local seo pricing, local seo packages, google business profile management cost, local seo cost per month
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 20/mo, CPC $0, competition 0.21. Not yet in `keyword-map.md`'s pool — added below.

### how to get more google reviews for my business
- **Page:** `/blog/how-to-get-more-google-reviews/`
- **Type:** Blog post
- **Secondaries:** get google reviews, google review link, ask customers for reviews, google business profile reviews
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 20/mo, CPC $9.28, competition 0.77. Not yet in `keyword-map.md`'s pool — added below. Note: the pool's existing "website not generating leads what to do" (est. 400/mo) was checked and returned no tracked volume in Semrush's `ca` database — flagging that estimate as likely wrong rather than picking it.

### how to choose a web designer
- **Page:** `/blog/how-to-choose-a-web-designer/`
- **Type:** Blog post
- **Secondaries:** web design agency checklist, questions to ask a web designer, how to pick a website designer, web designer vs agency
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 50/mo (highest of the batch checked).

### how long does it take to build a website
- **Page:** `/blog/how-long-does-it-take-to-build-a-website/`
- **Type:** Blog post
- **Secondaries:** website build timeline, how fast can a website be built, website development timeline, fast website vs custom website timeline
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 20/mo, CPC $2.72. Checked alongside "how to get more roofing leads" (20/mo), "how often should i post on social media" (20/mo), and several zero-volume candidates ("how to get more contractor leads", "how to market a contracting business", "diy website vs hiring a designer", "website vs google business profile") that were not used.

### free website preview GTA contractors
- **Page:** `/preview/`
- **Type:** Landing page (social-traffic conversion page, not a blog/service-hub page) — minimal nav, single CTA
- **Secondaries:** free homepage preview, home improvement website preview, free website preview Ontario
- **Source:** not verified via Semrush — this page is built for paid/organic social traffic (Instagram, Facebook, TikTok, LinkedIn), not primarily for organic search ranking, so the title/keyword is descriptive rather than volume-driven. Topically distinct from the homepage's existing "free preview" offer, which is a secondary CTA there rather than the whole page's purpose.

### how often should i post on social media
- **Page:** `/blog/how-often-should-i-post-on-social-media/`
- **Type:** Blog post
- **Secondaries:** social media posting frequency for small business, how many times a week should a business post on social media, social media content schedule for contractors, social media tips for home service businesses
- **Source:** verified via Semrush `phrase_these` (database `ca`) in an earlier session: volume 20/mo. Checked alongside the batch for "how long does it take to build a website" but not used until now.

### logo design toronto
- **Page:** `/branding/`
- **Type:** Service page
- **Secondaries:** brand identity design, business branding services, construction company logo design
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 260/mo, difficulty 20. The originally-proposed primary "small business branding services GTA" was checked too and returned zero tracked volume — not used. "logo design durham region", "logo design ajax" and "contractor branding services" also returned zero volume and were dropped from the secondary cluster.

### website design for roofing companies
- **Page:** `/roofing/`
- **Type:** Trade landing page
- **Secondaries:** roofer website design, roof repair [city] (per-city, not yet built as separate pages)
- **Source:** not verified via Semrush (no API units available) — picked on topical judgment per `keyword-map.md`'s "Trade pages (later)" queue. Real person-search plausibility: high (matches "roofer website" search pattern seen across the web-design niche).

### website design for hvac companies
- **Page:** `/hvac/`
- **Type:** Trade landing page
- **Secondaries:** hvac contractor website, furnace repair [city] (not yet built)
- **Source:** unverified, topical judgment — see note on `/roofing/` above.

### website design for plumbing companies
- **Page:** `/plumbing/`
- **Type:** Trade landing page
- **Secondaries:** plumber website design, emergency plumber [city] (not yet built)
- **Source:** unverified, topical judgment.

### website design for renovation companies
- **Page:** `/renovations/`
- **Type:** Trade landing page
- **Secondaries:** renovation contractor website, kitchen renovation [city] (not yet built)
- **Source:** unverified, topical judgment.

### website design for landscaping companies
- **Page:** `/landscaping/`
- **Type:** Trade landing page
- **Secondaries:** landscaper website design, lawn care [city] (not yet built)
- **Source:** unverified, topical judgment.

### website design for electrical contractors
- **Page:** `/electrical/`
- **Type:** Trade landing page
- **Secondaries:** electrician website design, panel upgrade [city] (not yet built)
- **Source:** unverified, topical judgment.

### website design for painting companies
- **Page:** `/painting/`
- **Type:** Trade landing page
- **Secondaries:** house painter website, exterior painting [city] (not yet built)
- **Source:** unverified, topical judgment.

### website design for general contractors
- **Page:** `/general-contractors/`
- **Type:** Trade landing page
- **Secondaries:** general contractor website design, home addition [city] (not yet built)
- **Source:** unverified, topical judgment.

### local seo for small business
- **Page:** `/blog/local-seo-for-small-business/`
- **Type:** Blog post
- **Secondaries:** what is local seo, google business profile ranking factors, local seo ranking factors, how does local seo work, local seo vs seo
- **Source:** verified via Semrush `phrase_these` (database `ca`): volume 320/mo, keyword difficulty 22, informational intent — the highest verified volume of any blog post published so far. Checked alongside "what is local seo" (110/mo, KD 63 — harder, lower volume, not used as primary) and several zero-volume candidates ("how to get a business listed on google maps" returned 10/mo, "how often should i update my website" 10/mo, "is seo or paid ads better for contractors" no tracked volume).

---

## How to add an entry
After `/blog` or `/service` publishes a page, append a new `###` section here in the same format: primary keyword, page URL, type, and the secondary cluster used. Do this before reporting the task done — an un-logged keyword will get reused by the next run.

### local seo for contractors
- **Page:** `/local-seo/` (added 2026-12-04)
- **Type:** Service page
- **Secondaries:** local SEO services, local SEO for home improvement businesses, SEO for contractors
- **Note:** unverified theme. Distinct from `/google-business-profile/` (the listing itself) and the informational blog posts on local SEO cost and timelines.

### content marketing for contractors
- **Page:** `/content-marketing/` (added 2026-12-04)
- **Type:** Service page
- **Secondaries:** blog marketing for contractors, contractor website content
- **Note:** unverified theme.

### contractor website optimization
- **Page:** `/website-optimization/` (added 2026-12-04)
- **Type:** Service page
- **Secondaries:** website optimization for small business, improve existing website
- **Note:** unverified theme. Redesign terms stay on `/web-design/#redesign`.

### business directory listings for contractors
- **Page:** `/business-directory-listings/` (added 2026-12-04)
- **Type:** Service page
- **Secondaries:** local citations, NAP consistency
- **Note:** unverified theme. The free `/directory-scan/` tool targets the scan, not the service.

### free online visibility assessment
- **Page:** `/free-visibility-assessment/` (added 2026-12-04)
- **Type:** Lead page (primary offer)

### home improvement industries (hub)
- **Page:** `/industries/` (added 2026-12-04)
- **Type:** Industry index / hub page

### digital marketing / SEO for contractors in <city> (location pages)
- **Pages:** `/locations/<slug>/` for Ajax, Pickering, Whitby, Oshawa, Scarborough, Toronto, Markham, Vaughan, Richmond Hill, Mississauga, Brampton, plus region hubs `/locations/durham-region/` and `/locations/greater-toronto-area/` (added 2026-12-04 at the owner's request).
- **Update:** all remaining towns on `/locations/` plus York, Peel and Halton Region hubs were added the same day at the owner's request (37 location pages; average overlap 25%).
- **Type:** Location pages, generated from `src/_data/cityPages.js` by `src/locations/city.njk`. Each has its own intro, context, example searches, communities and FAQs (measured 2026-12-04: average 5-word-shingle overlap between pages 22%).
- **Note:** unverified themes. Distinct from `/web-design-ajax/` ("web design ajax"), which `/locations/ajax/` links to. Don't add `/locations/<city>/` pages without genuinely local copy (see the rules at the top of `cityPages.js`).
