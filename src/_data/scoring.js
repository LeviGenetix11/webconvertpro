// Exposes the live scoring configuration to templates, so /visibility-report-methodology/ always
// documents exactly what lib/site-audit.js computes (no hand-copied weights to drift).
import { SCORE_CATEGORIES } from "../../lib/site-audit.js";

const CHECK_LABELS = {
  title: "Page title present and a sensible length",
  meta_description: "Search description present and a sensible length",
  h1: "One clear main heading",
  local_schema: "LocalBusiness structured data present",
  noindex: "Page not blocked from Google (no noindex)",
  img_alt: "Images have descriptions (alt text)",
  og_image: "Link preview image set",
  psi_seo: "Google PageSpeed SEO checks (when measured)",
  viewport: "Mobile viewport set up",
  tel_link: "Tap-to-call phone link",
  psi_a11y: "Google PageSpeed accessibility checks (when measured)",
  speed: "Google PageSpeed mobile performance (when measured)",
  reachable: "Homepage loads without an error",
  https: "Loads over HTTPS",
  https_redirect: "Plain http:// redirects to HTTPS",
};

export default SCORE_CATEGORIES.map((c) => ({ ...c, checks: c.keys.map((k) => CHECK_LABELS[k] || k) }));
