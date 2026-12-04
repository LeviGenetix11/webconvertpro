// Health check for uptime monitors and post-deploy smoke tests.
//
// GET /api/health                      -> { ok: true } (public, reveals nothing)
// GET /api/health  + Authorization: Bearer $CRON_SECRET
//                                      -> which integrations are configured and which feature
//                                         switches are on (booleans only, never values), plus a
//                                         live Brevo API reachability check.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const authed = Boolean(process.env.CRON_SECRET) && req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`;
  if (!authed) { res.status(200).json({ ok: true }); return; }

  const has = (k) => Boolean(process.env[k]);
  const mode = (k, dflt) => (process.env[k] || dflt).toLowerCase();
  let brevo = "not_configured";
  if (has("BREVO_API_KEY")) {
    try {
      const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": process.env.BREVO_API_KEY, accept: "application/json" }, signal: AbortSignal.timeout(5000) });
      brevo = r.ok ? "ok" : `error_${r.status}`;
    } catch (e) { brevo = "unreachable"; }
  }
  const configured = {
    BREVO_API_KEY: has("BREVO_API_KEY"), CRON_SECRET: has("CRON_SECRET"),
    GOOGLE_CALENDAR: has("GOOGLE_CLIENT_ID") && has("GOOGLE_CLIENT_SECRET") && has("GOOGLE_REFRESH_TOKEN"),
    PAGESPEED_API_KEY: has("PAGESPEED_API_KEY"), MAKE_WEBHOOK_URL: has("MAKE_WEBHOOK_URL"),
  };
  const switches = {
    PREVIEW_CONFIRMATION_MODE: mode("PREVIEW_CONFIRMATION_MODE", "off"),
    LEAD_EMAILS_MODE: mode("LEAD_EMAILS_MODE", "off"),
    QUICK_CHECK_MODE: mode("QUICK_CHECK_MODE", "on"),
    PAGESPEED_MODE: mode("PAGESPEED_MODE", "on"),
  };
  const problems = [];
  if (!configured.BREVO_API_KEY && !configured.MAKE_WEBHOOK_URL) problems.push("no lead destination configured: forms will fail");
  if (brevo !== "ok" && configured.BREVO_API_KEY) problems.push(`Brevo API ${brevo}`);
  if (switches.LEAD_EMAILS_MODE !== "on") problems.push("LEAD_EMAILS_MODE is not 'on': form success messages promise confirmation emails that won't be sent");
  if (!configured.GOOGLE_CALENDAR) problems.push("Google Calendar not configured: bookings won't sync to Brevo");
  res.status(problems.length ? 503 : 200).json({ ok: problems.length === 0, brevo, configured, switches, problems, at: new Date().toISOString() });
}
