# Phase 3 — Namecheap Private Email & Brevo Conversations

## Checked directly before writing manual instructions
- `GET /v3/conversations` against the live Brevo API → `404`. No public endpoint for Brevo
  Conversations exists (signature, routing, or otherwise).
- No API/credential access exists for the Namecheap account in this session — would need separate,
  explicit setup (Namecheap's API requires IP allowlisting and a separate API key request process
  through their own dashboard).

## What this means
Everything in this phase is manual, confirmed rather than assumed:
- **Sender identity**: already correct everywhere it's used in code — `levi@webconvertpro.com`,
  "Web Convert Pro" — see `brevo-setup/crm-config.json` and the email signatures in
  `email-signatures/`.
- **Signature installation**: see `email-signatures/README.md` for exact steps in both Brevo
  Conversations and Namecheap's webmail.
- **Inbound email → Brevo Conversations routing**: not configured. This typically needs either
  (a) Namecheap Private Email forwarding a copy to a Brevo-provided inbound address, or (b) Brevo
  Conversations connecting directly via IMAP/SMTP credentials entered in Brevo's own UI. Both are
  manual, UI-only steps — enter your Namecheap email password directly into Brevo's own connection
  screen when you get to this, never into this chat or any file in this repo.
- **Outgoing SMTP** (`mail.privateemail.com:587`, STARTTLS): standard Namecheap settings, unchanged
  by anything built this session — confirm current correct values in Namecheap's own help docs
  before entering them anywhere, since I have no way to verify them against a live account.

## No action taken here
No credentials were requested, printed, or stored. This page exists to document what was checked
and why the remaining work is manual, not to track a secret anywhere.
