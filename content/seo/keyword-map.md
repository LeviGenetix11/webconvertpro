# Keyword map

**Volumes below are estimates from the WebConvertPro project files and have not been verified.** Check them in Google Search Console, Google Keyword Planner or Semrush before you invest in a topic. One page targets one main keyword.

## Pages already on the site
| Page | Main keyword | Secondary keywords |
|---|---|---|
| `/` | web design for home services businesses GTA | website design services, small business web design |
| `/starter/` | fast website for small business | quick small business website, website live in 24 hours |
| `/web-design/` | small business web design | custom website design, website redesign services |
| `/google-business-profile/` | google business profile management | google maps ranking, google business profile optimization |
| `/local-seo/` | local seo for contractors | local SEO services, SEO for contractors (unverified, added 2026-12-04) |
| `/content-marketing/` | content marketing for contractors | blog marketing for contractors (unverified) |
| `/website-optimization/` | contractor website optimization | improve existing website (unverified) |
| `/business-directory-listings/` | business directory listings for contractors | local citations, NAP consistency (unverified) |
| `/` | digital marketing for contractors | digital marketing for home improvement businesses, local business visibility (unverified, changed 2026-12-04) |
| `/social-media/` | social media content for small business | organic content creation, social media for contractors |
| `/branding/` | logo design toronto | brand identity design, business branding services, construction company logo design |
| `/blog/how-much-does-a-business-website-cost-ontario/` | how much does a business website cost | website cost Ontario, small business website price |
| `/blog/what-to-put-on-a-contractor-website-homepage/` | contractor website design | contractor website examples, trades website |
| `/blog/how-to-improve-website-conversion-rate/` | how to improve website conversion rate | website not generating leads what to do, how to increase website leads, website conversion rate benchmark |
| `/blog/how-often-should-i-post-on-social-media/` | how often should i post on social media | social media posting frequency for small business, how many times a week should a business post on social media, social media content schedule for contractors |

## Keyword pool (from project research, unverified)
| Keyword | Est. volume | Difficulty | Intent | Plan |
|---|---|---|---|---|
| web design company near me | 5,400 | Medium | Commercial | Home page + GBP |
| website design services | 3,600 | Medium | Commercial | `/web-design/` |
| small business web design | 2,400 | Medium | Commercial | `/web-design/` |
| how much does a business website cost | 2,400 | Low | Info | Blog (published) |
| website redesign services | 1,800 | Medium | Commercial | Section on `/web-design/` |
| web design toronto | 1,300 | Medium | Local | City page (later) |
| how to improve website conversion rate | 1,600 | Low | Info | Blog (published) |
| best web design company for small business | 800 | Low | Commercial | Blog |
| website not generating leads what to do | 400 (checked 2026-11-21 via Semrush: no tracked volume in `ca` database — this estimate looks wrong) | Low | Info | Blog (not used — see note) |
| web design oshawa | 70 | Low | Local | City page |
| web design ajax | 50 | Low | Local | City page (published) |
| web design pickering | 30 | Low | Local | City page |
| how long does local seo take to work | 90 (verified, Semrush `ca`) | 17 (verified) | Info | Blog (published) |
| how much does local seo cost | 20 (verified, Semrush `ca`) | n/a | Info | Blog (published) |
| how to get more google reviews for my business | 20 (verified, Semrush `ca`) | n/a | Info | Blog (published) |
| web design brampton | Unverified — not yet checked | Unverified | Local | City page (queued) |
| web design vaughan | Unverified — not yet checked | Unverified | Local | City page (queued) |
| web design burlington | Unverified — not yet checked | Unverified | Local | City page (queued) |
| how to choose a web designer | 50 (verified, Semrush `ca`) | n/a | Info | Blog (published) |
| how long does it take to build a website | 20 (verified, Semrush `ca`) | n/a | Info | Blog (published) |
| how often should i post on social media | 20 (verified, Semrush `ca`) | n/a | Info | Blog (published) |
| logo design toronto | 260 (verified, Semrush `ca`) | 20 (verified) | Commercial | `/branding/` (published) |
| brand identity design | 260 (verified, Semrush `ca`) | 35 (verified) | Commercial | Secondary on `/branding/` |
| business branding services | 140 (verified, Semrush `ca`) | 36 (verified) | Commercial | Secondary on `/branding/` |
| construction company logo design | 20 (verified, Semrush `ca`) | n/a | Commercial | Secondary on `/branding/` |
| small business branding services gta | 0 (checked 2026-11-26 via Semrush: no tracked volume in `ca` database) | n/a | — | Not used as primary — see note below |
| local seo for small business | 320 (verified, Semrush `ca`) | 22 (verified) | Info | Blog (published) |
| what is local seo | 110 (verified, Semrush `ca`) | 63 (verified) | Info | Not used — lower volume, higher difficulty than "local seo for small business" |

## Local city pages (build after the core pages rank)
One page per city, each with unique content (local examples, local reviews, local trades), not a copy with the city swapped:
Ajax (published, `/web-design-ajax/`), Pickering, Whitby, Oshawa, Clarington, Scarborough, Markham, Richmond Hill, Mississauga, Oakville.

**Added 2026-11-22:** Brampton, Vaughan and Burlington were missing from this queue and from `src/_data/site.json`'s `cities` list despite being some of the largest cities in their regions (Brampton is Peel Region's biggest city, bigger than Mississauga; Vaughan is a large York Region city; Burlington is Halton's second city after Oakville). Added to both files as queued, unverified-keyword city pages — not yet built, no page or stub exists for any of the three yet.

URL format: `/web-design-<city>/`. The Ajax page was built from the homepage template (`src/index.njk`), by request, rather than the `/web-design/` service-page template — pick whichever base fits the next city when you build one.

## Trade pages (published 2026-11-29)
Eight trade landing pages built from a shared layout (`src/_includes/layouts/trade-page.njk`) with
genuinely distinct copy per trade (pain points, features, local SEO guidance, FAQs) — not a
template with the trade name swapped. All primary keywords below are unverified (topical judgment
only, no Semrush units available) — see `used-keywords.md` for the per-page detail.

| Page | Primary keyword |
|---|---|
| `/roofing/` | website design for roofing companies |
| `/hvac/` | website design for hvac companies |
| `/plumbing/` | website design for plumbing companies |
| `/renovations/` | website design for renovation companies |
| `/landscaping/` | website design for landscaping companies |
| `/electrical/` | website design for electrical contractors |
| `/painting/` | website design for painting companies |
| `/general-contractors/` | website design for general contractors |

Not yet built: per-city variants of each trade (e.g. "roof repair Whitby") — queued, same as the
local city pages above.
