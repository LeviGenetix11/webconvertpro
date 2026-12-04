# CTA library

Canonical calls to action. Reuse these exact phrases on new pages instead of drifting into new wording. Consistency compounds. Updated 2026-12-04 for the repositioning (`content/brand/brand.md`): the **primary** site-wide action is now the Free Online Visibility Assessment. The Free Website Preview stays as the secondary offer, for owners who need a new or redesigned website.

## The two offers, in one line each
- **Primary:** "A free, personalised review of how easily customers can find and trust your business online, with recommendations within two business days." → `/free-visibility-assessment/`
- **Secondary:** "We build your new homepage first. You see it before you pay." → `/preview/` (or the form on `/contact/`)

## Primary buttons (`.btn--primary`), the assessment
- "Get My Free Visibility Assessment" (default, use this one most)
- "Discover My Growth Opportunities" (the "already have a website" section)
- "Improve My Online Presence"
- "Get Found by More Customers"
- "Send my assessment request" (assessment form submit button)

Link to `/free-visibility-assessment/` (or `#visibility-assessment` on the homepage, which has the form).

## Secondary / ghost buttons (`.btn--ghost`)
- "Explore Our Services" → `/services/`
- "View Our Work" → `/#portfolio`
- "Request a Free Website Preview" → `/preview/`
- "See pricing" → `/services/#pricing`

Never use "Learn more" or "Click here" on its own as link text (see `references/style.md`).

## Website preview CTAs (secondary offer, on website-specific pages)
On `/web-design/`, `/starter/`, `/preview/`, `/contact/` and the city web-design pages the preview is still the main ask, because those visitors want a website:
- "Get my free website preview" / "Get my free preview"
- "Build my free preview" (form submit button)

## Service-specific links (keep the `?service=` query param: it pre-selects the contact form dropdown, see `src/assets/js/main.js`)
- Starter: `/contact/?service=starter`
- Growth (custom website): `/contact/?service=growth`
- Growth Partner: `/contact/?service=growth-partner`
- Redesign: `/contact/?service=redesign`
- Not sure / hub pages: `/contact/?service=not-sure`
- Location pages additionally pass `&city=<City>` to pre-fill the city field.

## Lead form section headings (`formHeading` / `formSub`)
- Assessment (default on hubs, industry and non-website service pages): "Find out how easily customers can find you" / "Tell us about your business. A real person reviews your website, Google Business Profile and local search visibility and sends you personalised recommendations within two business days. No commitment."
- Preview (website pages): "See your new website before you pay" / "Send us your business name and what you do. We build a working first draft of your new homepage with your logo, services and service area, then walk you through it on a 15-minute call. If you don't like it, you don't pay anything."

## Microcopy under primary buttons
- "Personalized recommendations. No commitment."
- "Reviewed by a person, not just a tool."

## Closing line for blog posts
End every post with a short CTA block (not a hard sell) that links to the most relevant service page, then offers the free visibility assessment (or the preview, if the post is about websites). Don't paste the full lead form mid-post.
