# Phase 15 — Cost review

Checked directly on 2026-12-02 (not estimated from memory):

| Service | Plan | Current usage | Cost |
|---|---|---|---|
| Vercel | Hobby (free) | 2% of CDN requests, 0% function invocations, <1% everything else (last 30 days) | $0/month |
| Brevo | Free | 47 attributes, 25 lists, 33 templates, 300 emails/day limit (not yet used — workflows blocked) | $0/month |
| Make.com | **Core** (user-upgraded 2026-12-01) | 0 of 10,000 operations used this cycle (cycle: 2026-12-02 → 2027-01-02, confirmed via API) | Paid plan — billed outside this review, not re-verified here |
| Namecheap domain + Private Email | Existing, pre-paid | Unchanged by this work | No new cost |
| Vercel CLI | — | Installed as a devDependency, used for admin/deploy tasks only, no runtime cost | $0 |

**Nothing purchased, upgraded, or enabled by me this session.** No credits spent anywhere except Make.com, which the user upgraded themselves before asking for this work.

## Make.com Core plan limits (verified via API, 2026-12-02) — design scenarios around these
- **10,000 operations/month**, resets monthly (next reset 2027-01-02). Mega-prompt Step 4's 23
  scenarios need to collectively stay under this — prefer webhook/event triggers over polling, and
  batch where possible (already the stated design goal).
- **40-second max execution time** per scenario run — matters for anything calling slow APIs (GBP,
  AI content generation) in a single run.
- **Only 1 "premium app" connection** allowed on Core (`premiumApps: 1` in the license). Some of
  Make's built-in modules are flagged premium (varies by app) — if a planned scenario needs two
  different premium-tier apps at once, one may need a workaround (e.g. a generic HTTP module instead
  of the dedicated app module) rather than assuming both connect for free.
- **1 Make AI Tools slot** (`makeAITools: 1`) and **bring-your-own-LLM-key is enabled**
  (`llmBringYourOwnKey: true`) — confirms OpenAI/Claude API keys can be used directly in scenarios
  rather than being limited to Make's own metered AI credits.

## Things that WILL cost money eventually, flagged so they're not a surprise
- **Formspree** is still active for `branding-preview` (the one form with a file upload) — its free
  tier caps at 50 submissions/month combined across every form still using it (just this one now).
  Low risk at current volume; revisit if that one form's traffic grows.
- **Brevo's free tier** caps at 300 emails/day — not a concern until the 8 workflows are live and
  actually sending; worth checking again once they are.
- Anything in the still-blocked phases (Notion, Google Workspace, Make.com, social scheduling) may
  have their own pricing once connected — not assessed yet since none are connected.

## Recommended spending alerts (not set up — no payment method should be touched without asking)
- Vercel: Settings → Usage → set an alert threshold comfortably above current usage, just as an
  early warning, not because a limit is close.
- Brevo: watch the 300 emails/day free-tier ceiling once workflows go live.
