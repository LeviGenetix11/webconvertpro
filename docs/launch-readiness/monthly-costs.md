# Phase 15 — Cost review

Checked directly on 2026-12-02 (not estimated from memory):

| Service | Plan | Current usage | Cost |
|---|---|---|---|
| Vercel | Hobby (free) | 2% of CDN requests, 0% function invocations, <1% everything else (last 30 days) | $0/month |
| Brevo | Free | 47 attributes, 25 lists, 33 templates, 300 emails/day limit (not yet used — workflows blocked) | $0/month |
| Namecheap domain + Private Email | Existing, pre-paid | Unchanged by this work | No new cost |
| Vercel CLI | — | Installed as a devDependency, used for admin/deploy tasks only, no runtime cost | $0 |

**Nothing purchased, upgraded, or enabled this session.** No credits spent anywhere.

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
