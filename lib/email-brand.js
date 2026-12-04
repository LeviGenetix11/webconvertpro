// Shared HTML envelope for every WebConvertPro email: Brevo templates (provisioned by
// brevo-setup/setup.mjs via the email-wrapper.mjs re-export) AND emails rendered at runtime by
// the backend (lib/lead-emails.js, lib/site-audit.js). One source, so branding never drifts.
// CASL requires: sender identification, a physical mailing address, and a working unsubscribe
// mechanism in every commercial electronic message. Sender identity and address below are real,
// pulled from the account's own Brevo profile (GET /v3/account) — never invented.
//
// UNSUBSCRIBE TAG: verified 2026-12-02 by sending a real Brevo test campaign containing
// `{{ unsubscribe }}` to the account's own inbox and confirming it rendered as a working link
// (not left as literal text) — not guessed, and not taken from a secondary source. developers.brevo.com
// never documented this tag, and help.brevo.com blocks automated fetches, so this was the only way
// to confirm it with certainty before shipping it into 33 CASL-sensitive templates.

export const SENDER = { name: "Web Convert Pro", email: "levi@webconvertpro.com" }; // footer business name (legal identity)
export const FROM = { name: "Levi | WebConvertPro", email: "levi@webconvertpro.com" }; // sender display name
export const BUSINESS_ADDRESS = "16 Bellotti Crescent, Ajax, ON L1Z 0M2, Canada";
export const SITE_URL = "https://webconvertpro.com";
export const LOGO_URL = "https://webconvertpro.com/assets/img/logo.png?v=2";
export const UNSUBSCRIBE_PLACEHOLDER = "{{ unsubscribe }}";
// Verified directly by the account owner 2026-12-02 — LinkedIn/YouTube omitted, no verified profile.
export const SOCIAL = {
  facebook: "https://www.facebook.com/profile.php?id=61597095414354",
  instagram: "https://www.instagram.com/webconvertpro/",
  tiktok: "https://www.tiktok.com/@webconvertpro",
};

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
<a href="${SITE_URL}/"><img src="${LOGO_URL}" alt="WebConvertPro" width="140" style="display:block;border:0;max-width:140px;height:auto;"></a>
</td></tr>
<tr><td style="padding:20px 32px 32px;font-size:16px;line-height:1.55;">
${bodyHtml}
</td></tr>
<tr><td style="padding:20px 32px;background:#EEF1F6;font-size:12px;color:#64748B;line-height:1.6;text-align:center;">
<a href="${SITE_URL}/"><img src="${LOGO_URL}" alt="WebConvertPro" width="90" style="display:inline-block;border:0;max-width:90px;height:auto;margin-bottom:10px;"></a><br>
${SENDER.name} &middot; ${BUSINESS_ADDRESS}<br>
Questions? Reply to this email or write to <a href="mailto:${SENDER.email}" style="color:#1769D2;">${SENDER.email}</a><br>
<a href="${SOCIAL.facebook}" style="color:#64748B;">Facebook</a> &middot;
<a href="${SOCIAL.instagram}" style="color:#64748B;">Instagram</a> &middot;
<a href="${SOCIAL.tiktok}" style="color:#64748B;">TikTok</a><br>
<a href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:#64748B;">Unsubscribe from these emails</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// Transactional envelope (service messages sent by api/submit-lead.js regardless of marketing
// consent): same branding and sender identification, but no social links and no unsubscribe link,
// so it carries nothing promotional.
export function wrapTransactionalHtml(bodyHtml, { preheader = "" } = {}) {
  return wrapHtml(bodyHtml, { preheader })
    .replace(/<a href="https:\/\/www\.facebook\.com[\s\S]*?TikTok<\/a><br>\n/, "")
    .replace(/<a href="\{\{ unsubscribe \}\}"[^\n]*\n/, "");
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
  return `${bodyText}\n\n—\n${SENDER.name}\n${BUSINESS_ADDRESS}\nQuestions? Reply to this email or write to ${SENDER.email}.\nFacebook: ${SOCIAL.facebook}\nInstagram: ${SOCIAL.instagram}\nTikTok: ${SOCIAL.tiktok}\nUnsubscribe: ${UNSUBSCRIBE_PLACEHOLDER}\n`;
}
