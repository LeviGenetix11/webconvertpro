# Phase 2 — DNS & domain authentication

## Authoritative provider (verified, not assumed)
Confirmed via a live `nslookup -type=NS webconvertpro.com`: nameservers are
`dns1.registrar-servers.com` / `dns2.registrar-servers.com` — Namecheap's own default nameserver
pattern. Independently cross-confirmed by Brevo's own domain-add API response
(`"domain_provider": "Namecheap"`). **Both checked directly, not assumed.**

## Current MX records (live, confirmed working)
```
webconvertpro.com    MX 10   mx1.privateemail.com
webconvertpro.com    MX 10   mx2.privateemail.com
```
Namecheap Private Email is genuinely the active mail provider. **Do not touch these.**

## The SPF conflict (resolved by asking, not guessing)
Existing record: `v=spf1 include:zohocloud.ca include:spf.leadconnectorhq.com ~all` — references
Zoho Cloud and GoHighLevel/LeadConnector, neither of which matches the actual Namecheap Private
Email setup. Asked the account owner directly on 2026-12-02: **confirmed both are old/unused**,
safe to replace.

## Exact records to apply (manual — no Namecheap API access exists for this account)

| Type | Host | Value | TTL |
|---|---|---|---|
| TXT | `@` | `v=spf1 include:spf.privateemail.com include:spf.brevo.com ~all` | Automatic (or 3600) |
| TXT | `@` | `brevo-code:45669f51ccc73e118fba73f1cde584a5` | Automatic |
| CNAME | `brevo1._domainkey` | `b1.webconvertpro-com.dkim.brevo.com` | Automatic |
| CNAME | `brevo2._domainkey` | `b2.webconvertpro-com.dkim.brevo.com` | Automatic |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` | Automatic |

**The first TXT row REPLACES the existing `@` SPF record** (only one SPF record is valid per
domain — don't add a second one). It must include **both** `spf.privateemail.com` (the live mailbox
provider — corrected 2026-12-02; an earlier version of this table omitted it, which would have made
everyday mailbox email fail SPF) and `spf.brevo.com`. The `brevo-code` TXT is a separate, additional `@` TXT record
(multiple non-SPF TXT records at the same host are fine). No `_dmarc` record exists yet, so that
one is a clean addition.

## Steps
1. Log into Namecheap → Domain List → `webconvertpro.com` → Advanced DNS.
2. Edit the existing SPF TXT record to the new value above (don't delete-then-recreate if the UI
   offers an edit-in-place option — less risk of a propagation gap).
3. Add the `brevo-code` TXT, the two DKIM CNAMEs, and the DMARC TXT as new records.
4. Wait for propagation (minutes to a few hours).
5. Verify via `GET /v3/senders/domains` on Brevo's API (or ask Claude to re-check) — look for
   `"authenticated": true, "verified": true`.

## Status
✅ **Applied and verified 2026-12-02.** All five records confirmed live on Namecheap's authoritative
nameserver and on Google (8.8.8.8) and Cloudflare (1.1.1.1) public resolvers. Brevo authentication
triggered via `PUT /v3/senders/domains/webconvertpro.com/authenticate`; `GET` now returns
`"verified": true, "authenticated": true` with all four Brevo records (`dkim1`, `dkim2`,
`brevo_code`, `dmarc`) at `status: true`. MX records untouched.

Optional cleanup: five leftover GoHighLevel/Mailgun records on the `mailer.` subdomain (`mailer` SPF,
`_dmarc.mailer`, and `krs`/`mailo`/`mx` `_domainkey` keys) are harmless and can be deleted at will.
Optional extra: Private Email's own DKIM (`default._domainkey`) is not set up yet.

Later: once a few weeks of DMARC reports look clean, consider tightening `p=none` → `p=quarantine`.
