# Deploy to Vercel

Netlify stopped deploying because its usage credits ran out. This gets the same site live on Vercel instead. `netlify.toml` has since been removed (2026-11-27) now that the Vercel setup is confirmed working — see `docs/deploy-netlify.md` if you ever need to reconstruct it to go back to Netlify.

## 1. Connect the repo

1. Go to vercel.com, sign in (GitHub login is easiest).
2. **Add New → Project → Import** `LeviGenetix11/webconvertpro`.
3. Vercel reads `vercel.json` in this repo and fills in the build command (`npm run build`) and output directory (`_site`) automatically. Framework preset: choose **Other**.
4. Click **Deploy**. First deploy takes 1–2 minutes; you'll get a `*.vercel.app` URL.

## 2. Set up form handling (Make.com webhook, as of 2026-12)

Every form except `branding-preview` (the one with a file upload — still on Formspree, see
`MAKE-BREVO-SETUP.md`) now POSTs to this site's own serverless function, `api/submit-lead.js`,
which forwards a normalized payload to a Make.com webhook feeding Brevo. Vercel deploys this
function automatically from the `api/` folder at the repo root — no separate configuration needed
for that part. What *does* need setting up, once per environment:

1. In the Vercel dashboard → your project → **Settings → Environment Variables**, add
   `MAKE_WEBHOOK_URL` with the real Make.com custom-webhook address, for **Production** and
   **Preview** at minimum.
2. Redeploy (or it takes effect on the next deploy) so the function can read it via
   `process.env.MAKE_WEBHOOK_URL`.
3. Full setup — the Make scenario itself, Brevo field mapping, testing steps — is in
   `MAKE-BREVO-SETUP.md`, not duplicated here.

This repo's old Formspree-only setup (previous revision of this section) is kept in git history if
you ever need to roll back — `branding-preview` still uses the exact same Formspree config
(`site.formspreeId`) it always did, so that one form needs no extra setup beyond what's already in
`src/_data/site.json`.

## 3. Connect webconvertpro.com

1. Vercel → your project → **Settings → Domains → Add** → `webconvertpro.com`.
2. Vercel shows the DNS records to add. Add them wherever you manage DNS for the domain (Namecheap).
3. Wait for DNS to propagate (minutes to a few hours), then Vercel auto-issues HTTPS.
4. If Netlify's domain is still attached there too, remove it from Netlify first (or your DNS points at whichever one still has the records) to avoid the two fighting over the same domain.

## After launch

Same as the Netlify checklist in `docs/deploy-netlify.md` — Search Console, GA4 ID in `site.json`, `content/seo/seo-checklist.md`. Nothing else about the site changes.
