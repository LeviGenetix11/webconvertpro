// Shared HTML envelope for every email template in email-templates.json.
// CASL requires: sender identification, a physical mailing address, and a working unsubscribe
// mechanism in every commercial electronic message. Sender identity and address below are real,
// pulled from the account's own Brevo profile (GET /v3/account) — never invented.
//
// UNSUBSCRIBE TAG: verified 2026-12-02 by sending a real Brevo test campaign containing
// `{{ unsubscribe }}` to the account's own inbox and confirming it rendered as a working link
// (not left as literal text) — not guessed, and not taken from a secondary source. developers.brevo.com
// never documented this tag, and help.brevo.com blocks automated fetches, so this was the only way
// to confirm it with certainty before shipping it into 33 CASL-sensitive templates.

export const SENDER = { name: "Web Convert Pro", email: "levi@webconvertpro.com" };
export const BUSINESS_ADDRESS = "16 Bellotti Crescent, Ajax, ON L1Z 0M2, Canada";
export const SITE_URL = "https://webconvertpro.com";
export const UNSUBSCRIBE_PLACEHOLDER = "{{ unsubscribe }}";

export function wrapHtml(bodyHtml, { preheader = "" } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>WebConvertPro</title>
</head>
<body style="margin:0;padding:0;background:#F7F9FC;font-family:Arial,Helvetica,sans-serif;color:#101D35;">
<span style="display:none;max-height:0;overflow:hidden;">${preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F9FC;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#FFFFFF;border-radius:12px;overflow:hidden;">
<tr><td style="padding:28px 32px 0;">
<a href="${SITE_URL}/" style="text-decoration:none;color:#101D35;font-weight:800;font-size:20px;">WebConvertPro</a>
</td></tr>
<tr><td style="padding:20px 32px 32px;font-size:16px;line-height:1.55;">
${bodyHtml}
</td></tr>
<tr><td style="padding:20px 32px;background:#EEF1F6;font-size:12px;color:#64748B;line-height:1.6;">
${SENDER.name} &middot; ${BUSINESS_ADDRESS}<br>
Questions? Reply to this email or write to <a href="mailto:${SENDER.email}" style="color:#1769D2;">${SENDER.email}</a>.<br>
<a href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:#64748B;">Unsubscribe from these emails</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function ctaButton(label, href) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#1769D2;border-radius:8px;">
<a href="${href}" style="display:inline-block;padding:13px 26px;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;">${label}</a>
</td></tr></table>`;
}

// Plain-text alternative: strips the HTML wrapper concerns, just needs the same message in text.
// Each template provides its own `text` field directly (see email-templates.json) rather than an
// auto-stripped HTML, since a hand-written plain-text version reads better than a regex-stripped one.
export function wrapText(bodyText) {
  return `${bodyText}\n\n—\n${SENDER.name}\n${BUSINESS_ADDRESS}\nQuestions? Reply to this email or write to ${SENDER.email}.\nUnsubscribe: ${UNSUBSCRIBE_PLACEHOLDER}\n`;
}
