// Moved to lib/email-brand.js (2026-12-04) so the deployed backend can render branded emails too
// (brevo-setup/*.mjs is excluded from Vercel deploys by .vercelignore). Re-exported for the setup scripts.
export * from "../lib/email-brand.js";
