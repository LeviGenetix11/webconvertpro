# Phase 1 — Infrastructure audit (2026-12-02)

| Component | Status | Detail |
|---|---|---|
| Website / landing pages | ✅ Verified | Eleventy static site, 30/30 automated checks passing. VSL page (`/preview/`) structurally complete, no video asset yet. |
| GitHub repository | ✅ Verified | `LeviGenetix11/webconvertpro`, clean working tree, all commits pushed through this session's work. |
| Vercel project | ✅ Verified | `reno-rise/webconvertpro`, linked (no duplicate created), `webconvertpro.com` domain intact, Hobby plan. |
| Environment variables | ✅ Verified | `BREVO_API_KEY` in Production/Preview/Development. `MAKE_WEBHOOK_URL` only set locally, not in Vercel — low-priority gap (fallback path exists in code but isn't live). |
| Brevo API integration | ✅ Verified | `api/submit-lead.js` calls Brevo directly; live-tested against both Vercel preview and production with disposable contacts. |
| Brevo contact attributes | ✅ Verified | 47 total (24 custom + Brevo defaults), confirmed via live `GET`. |
| Brevo contact lists | ✅ Verified | 25 total (23 ours + 2 Brevo defaults). |
| CRM pipelines | 📋 Manual only | Confirmed via a live `PUT` probe (`404`) that Brevo's API cannot create/rename/add/remove pipeline stages. Still showing default names (New, Qualifying, Demo scheduled, Pending commitment, In negotiation, Won, Lost). |
| CRM deals | ✅ Verified | Auto-created for "build my site" form types only (`hero`, `preview`, `contact`, `site-plan`); deduped via a `DEAL_ID` contact attribute. 0 for lead-magnet/tool-download form types, by design. |
| Email templates | ✅ Verified | All 33 created; unsubscribe tag and branded footer verified live. |
| Email workflows | ⛔ Blocked by API limitations | 0 of 8 exist — Brevo's `POST /v3/automation/workflows` returns a persistent `503`, confirmed across 6+ attempts in two sessions ~2 hours apart, including a bounded-backoff retry. This endpoint was only added to Brevo's API around 2026-11-30. |
| Namecheap Private Email | 🟡 Completed but unverified | MX records confirmed live (`mx1/mx2.privateemail.com`) via direct DNS lookup — mail genuinely flows through it. No API access configured for this account, so nothing beyond DNS-level confirmation was possible. |
| Domain authentication | 📋 Requires manual configuration | Brevo confirms `authenticated: false, verified: false`. DNS records obtained; see `dns-configuration.md`. |
| Existing analytics | ⛔ Blocked — needs real IDs | GA4/Meta Pixel/TikTok Pixel/Google Ads IDs are all empty in `src/_data/site.json`. Code already handles all four as safe no-ops until configured. |
| VSL campaign | 🟡 Partial | See `vsl-campaign.md`. |
| Admin dashboards | — By design | None built — Brevo's own CRM UI serves this role, per "don't build redundant infrastructure" from an earlier session. |

## Methodology note
Every line above was checked directly (live API calls, live DNS lookups, or direct file reads) on
2026-12-02, not inferred from an earlier session's summary or assumed unchanged.
