// Form-type rules shared by api/submit-lead.js, lib/lead-emails.js and the tests.
// Forms send a hidden `source`/`offer` value (e.g. "website-audit"); normalizeFormType turns it into
// the canonical key (lowercase, hyphens/spaces -> underscores) every lookup below uses.

export function normalizeFormType(value) {
  return String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

// Every form whose offer is "we build your homepage first, you see it before you pay": the hero
// form, the shared lead-form partial on contact/home/services/starter/web-design/locations, and
// every web-design-<city> landing page (the /service skill's naming).
const PREVIEW_PAGE_FORM_TYPES = new Set(["hero", "contact", "home", "services", "starter", "custom", "locations"]);
export function isPreviewPageForm(formType) {
  return PREVIEW_PAGE_FORM_TYPES.has(formType) || /^web_design_[a-z0-9_]+$/.test(formType);
}
// `preview` (the VSL page) is also a preview request, but keeps its own VSL lists/nurture.
export function isPreviewRequest(formType) {
  return isPreviewPageForm(formType) || formType === "preview";
}
// Deal-worthy = an actual "build my site" request, not a lead-magnet/tool download.
export function isDealWorthy(formType) {
  return isPreviewRequest(formType) || formType === "site_plan" || formType === "visibility_assessment";
}

// Which automatic email a form type gets (see lib/lead-emails.js). null = none.
export function leadEmailKind(formType) {
  if (isPreviewRequest(formType)) return "preview";
  switch (formType) {
    case "website_audit": return "website_audit";
    case "visibility_assessment": return "visibility_assessment";
    // The /google-business-profile/ page's "free GBP review" is the same deliverable as the local
    // visibility scorecard (profile vs. top local competitors, list of fixes, 1 business day).
    case "local_seo_audit": case "gbp": return "local_seo_audit";
    case "directory_scan": return "directory_scan";
    case "competitor_analysis": return "competitor_analysis";
    // Only the /branding-preview/ form. The /branding/ page form ("branding") is a package enquiry
    // ("we'll follow up to confirm scope"), not a brand preview, so it gets no automatic email.
    case "branding_preview": return "branding_preview";
    case "growth_assessment": case "digital_growth_assessment": return "growth_assessment";
    case "growth_playbook": return "growth_playbook";
    case "calculator": return "calculator";
    case "missed_call_calculator": return "missed_call_calculator";
    default: return null;
  }
}
