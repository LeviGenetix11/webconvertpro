# Email signatures

Four versions, all generated from the same verified data (`signature-data.json`). Open
`preview.html` directly in a browser (double-click it, no server needed) to see all four rendered
with a "Copy HTML" button under each.

| File | Use |
|---|---|
| `1-premium-html-signature.html` | Individual business emails (Gmail, Outlook, Apple Mail) |
| `2-brevo-conversations-signature.html` + `2-brevo-conversations-signature-plaintext.txt` | Brevo Conversations — see "Installing" below |
| `3-mobile-compact-signature.html` | Phone/tablet mail apps |
| `4-brevo-marketing-footer.html` | Reference copy of the footer already live in all 33 Brevo templates |

Built from real, verified information only: logo confirmed live at `https://webconvertpro.com/assets/img/logo.png`, phone/email from `src/_data/site.json`, Facebook/Instagram/TikTok URLs given directly by the account owner (2026-12-02). **LinkedIn and YouTube are intentionally omitted** — no verified profile exists for either; add them here once real URLs exist, never before.

## Installing — all manual, confirmed no API exists for either

- **Brevo Conversations**: checked `GET /v3/conversations` directly against the live API — `404`, no public endpoint for signatures. Open Brevo → Conversations → Settings → your agent profile, and paste the HTML version in; if the editor mangles pasted HTML, use the plain-text file instead.
- **Namecheap Private Email**: no API access exists for this account (would need separate, explicit credentials). Log into webmail at `privateemail.com` (or your desktop mail client's account settings) → Signature settings → paste `1-premium-html-signature.html`'s contents.
- **Gmail/Outlook/Apple Mail**: Settings → Signature → paste the HTML (most desktop clients render pasted HTML directly in their signature editor).

## Updating

Edit `signature-data.json` for the data (name, title, phone, social links), then hand-edit the four
`.html` files and `preview.html`'s embedded copies to match — there's no build step linking them
automatically; keep them in sync by hand when something changes. If you change the branded footer
(#4), also update `brevo-setup/email-wrapper.mjs` and re-run `node brevo-setup/fix-unsubscribe-tag.mjs`
to push the change out to all 33 live templates.
