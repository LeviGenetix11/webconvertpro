// Tracking IDs, read at BUILD time from Vercel environment variables (set them in the Vercel
// dashboard -> Settings -> Environment Variables, then redeploy). Falls back to site.json for
// backwards compatibility. None of these are secrets (they appear in page source by design), but
// keeping them in env means turning tracking on/off never needs a code change.
//
// Nothing loads until the visitor accepts the consent banner (src/assets/js/consent.js).
import { readFileSync } from "node:fs";

const site = JSON.parse(readFileSync(new URL("./site.json", import.meta.url), "utf8"));
const clean = (v, re) => { const s = String(v || "").trim(); return re.test(s) ? s : ""; };

const ga4 = clean(process.env.GA4_MEASUREMENT_ID || site.analyticsId, /^G-[A-Z0-9]{4,20}$/);
const ads = clean(process.env.GOOGLE_ADS_ID || site.googleAdsId, /^AW-\d{6,15}$/);
const adsLabel = clean(process.env.GOOGLE_ADS_CONVERSION_LABEL || site.googleAdsConversionLabel, /^[A-Za-z0-9_-]{4,40}$/);
const meta = clean(process.env.META_PIXEL_ID || site.metaPixelId, /^\d{8,20}$/);
const tiktok = clean(process.env.TIKTOK_PIXEL_ID || site.tiktokPixelId, /^[A-Z0-9]{10,30}$/);

export default { ga4, ads, adsLabel, meta, tiktok, any: Boolean(ga4 || ads || meta || tiktok) };
