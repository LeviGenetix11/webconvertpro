---
status: ON HOLD (paused by owner 2026-12-04, not started)
received: 2026-12-04
---

> **Status: on hold.** Saved verbatim so it can be picked up later. Nothing below has been implemented.
>
> Things to reconcile when it resumes (notes added by Claude, not part of the brief):
> - It changes the site-wide primary offer from the Free Website Preview to a Free Online Visibility Assessment. The automatic emails, success messages, owner task emails and audit-draft flow built on 2026-12-04 (commit `0dfaab4`, not yet deployed) are keyed to the current offers and would need a new "visibility_assessment" kind.
> - Proposed nav (8 items + mega menus) reverses the 2026-12-02 simplification from 8 to 5 items (commit `4c904e9`).
> - Proposed `/services/...`, `/industries/...` and `/locations/...` routes differ from existing indexed URLs (`/web-design/`, `/google-business-profile/`, trade pages at `/roofing/` etc., `/web-design-ajax/`). Keep the existing URLs or 301 them, and check `content/seo/used-keywords.md` and `references/seo.md` (zipper rule) before adding location pages.
> - New homepage title/meta and the tagline change touch `content/brand/brand.md`, `references/voice.md` and `references/cta.md` (canonical CTA text), so update those first.
> - "Terms and Conditions" in the footer: no such page exists yet. That's legal copy, so ask first.

# WebConvertPro — Complete Website Repositioning, SEO & Conversion Optimization

Act as a senior full-stack web developer, UI/UX designer, SEO specialist, conversion rate optimization expert and digital marketing strategist.

Your task is to audit, revise and enhance the entire existing WebConvertPro.com website.

## 1. Primary Objective

WebConvertPro is transitioning from being primarily positioned as a website design agency to a comprehensive digital growth agency specializing in home improvement businesses.

The entire website must communicate that we help businesses:

- Get discovered online.
- Increase their digital visibility.
- Improve their search engine presence.
- Build credibility and customer trust.
- Generate more qualified business inquiries.
- Convert website visitors into potential customers.
- Create more opportunities for long-term business growth.

Website design remains an important service, but it should no longer be presented as the company's sole or primary solution.

We want to appeal equally to businesses that:

- Do not currently have a website.
- Have an outdated website.
- Have a professional website but receive very little traffic.
- Struggle to appear in Google search results.
- Have an underoptimized Google Business Profile.
- Rely too heavily on word-of-mouth referrals.
- Want more customers and business opportunities.
- Need help improving their overall digital presence.

The fundamental message throughout the website should be that WebConvertPro helps businesses get more business through a stronger online presence.

## 2. Audit the Existing Codebase First

Before implementing changes:

- Inspect the entire repository.
- Understand the existing framework, technology stack and architecture.
- Review all pages, routes, components, layouts and styling.
- Identify existing reusable components.
- Inspect current navigation and footer structures.
- Review existing SEO metadata, structured data and sitemap configuration.
- Identify all existing calls to action.
- Inspect lead generation forms and submission functionality.
- Review mobile responsiveness.
- Identify content that positions WebConvertPro exclusively as a website design agency.
- Identify broken links, duplicated content and inconsistencies.
- Check existing analytics and conversion tracking integrations.

Preserve all working functionality.

Do not unnecessarily replace the technology stack, dependencies, existing branding, logos, colour palette or well-designed components.

Make targeted improvements while maintaining a cohesive visual identity.

Do not delete existing pages that may have SEO value. Where URL changes are necessary, implement appropriate permanent redirects.

## 3. Brand Positioning

Implement the following brand positioning throughout the website.

**Company name:** WebConvertPro

**Primary tagline:**

Get Found. Get Trusted. Get More Business.

**Supporting positioning:**

Digital Growth for Home Improvement Businesses.

**Core value proposition:**

WebConvertPro helps contractors and home improvement businesses increase their online visibility, build credibility and generate more business opportunities through professional websites, local SEO, Google Business Profile optimization, strategic content and branding.

Avoid positioning WebConvertPro as simply another website design company.

Position WebConvertPro as a strategic digital growth partner.

All copy should emphasize business outcomes before technical services.

For example:

Instead of:

"We build professional websites."

Use:

"We help your business get discovered online and turn interested visitors into potential customers."

Instead of:

"Get a beautiful new website."

Use:

"Build an online presence that works for your business."

Instead of:

"We offer SEO services."

Use:

"Help potential customers discover your business when they're searching for the services you provide."

Maintain a professional, confident, approachable and trustworthy tone.

Avoid exaggerated claims, fabricated statistics, guaranteed Google rankings, guaranteed revenue, fake testimonials or unrealistic promises.

Use Canadian English spelling where appropriate.

## 4. Main Navigation

Revise the main navigation across all pages.

The primary navigation should include:

- Home
- Services
- Industries
- Locations
- Portfolio
- About
- Blog
- Contact

Include a prominent primary CTA button:

Free Visibility Assessment

Implement responsive, accessible dropdown menus for Services, Industries and Locations.

### Services Dropdown

Include:

- All Services
- Website Design & Development
- Local SEO
- Google Business Profile Optimization
- Content & Blog Marketing
- Branding & Visual Identity
- Website Optimization
- Business Directory Listings

### Industries Dropdown

Include:

- All Industries
- Roofing Companies
- Renovation Contractors
- Landscaping Companies
- General Contractors
- Painting Companies
- Flooring Companies
- Plumbing Companies
- HVAC Companies
- Electrical Contractors
- Home Improvement Businesses

Preserve additional relevant industries already present in the codebase.

### Locations Dropdown

Locations must be a permanent part of the main navigation.

Include the following proposed target markets, while preserving any existing service locations:

- Toronto
- Pickering
- Ajax
- Whitby
- Oshawa
- Scarborough
- Markham
- Vaughan
- Richmond Hill
- Mississauga
- Brampton
- Durham Region
- Greater Toronto Area
- View All Locations

Treat these as proposed service areas, not verified physical office locations.

Do not claim that WebConvertPro has offices in these locations unless supported by existing business information.

If the number of navigation items becomes too large, implement a clean mega menu or organized dropdown layout.

Ensure all menus work properly on desktop, tablet and mobile, including keyboard navigation, focus states and touch interactions.

## 5. Homepage Hero Section

Reposition the homepage hero around business growth and online visibility.

Use the following messaging as the primary direction:

**Eyebrow text:**

DIGITAL GROWTH FOR HOME IMPROVEMENT BUSINESSES

**Main headline:**

Get Found Online. Get More Customers. Grow Your Business.

**Supporting description:**

We help contractors and home improvement businesses increase their online visibility, build credibility and generate more business opportunities through professional websites, local SEO, Google Business Profile optimization and strategic digital marketing.

**Primary CTA:**

Get My Free Visibility Assessment

**Secondary CTA:**

Explore Our Services

**Supporting microcopy:**

Personalized recommendations. No commitment.

Where visually appropriate, highlight three fundamental benefits:

- Get Discovered
- Build Trust
- Generate More Opportunities

Maintain a premium, clean, modern agency aesthetic.

Avoid overcrowding the hero section.

Ensure the primary value proposition and CTA are immediately visible on desktop and mobile.

## 6. Video Sales Letter Section

Create or revise the existing VSL section to reflect the new positioning.

Suggested heading:

Your Next Customer Is Searching for You. Will They Find You?

Suggested description:

Discover how WebConvertPro helps home improvement businesses become more visible, more credible and easier to find online — whether you need a new website or want to improve the one you already have.

Preserve existing video integrations and video assets where appropriate.

If the revised video has not yet been uploaded, retain a configurable video component that allows the new video to be added easily.

Do not fabricate video URLs or claim that an outdated video contains the revised messaging.

Include a clear CTA directly beneath the video.

## 7. Homepage Problem Section

Create a compelling section communicating the problems potential customers experience.

Suggested headline:

Great Work Means Nothing If Customers Can't Find You.

Address the following pain points:

- Competitors appearing ahead of your business in search results.
- A website that generates very little traffic.
- An outdated or incomplete Google Business Profile.
- Customers struggling to discover your services.
- Inconsistent branding and business information.
- Overdependence on referrals.
- Website visitors leaving without requesting a quote.
- Limited visibility in the areas your business serves.

Communicate that competitors are not necessarily providing better services. They may simply be easier to discover online.

Avoid excessively negative, fear-based or aggressive sales language.

## 8. WebConvertPro Growth Framework

Introduce a branded four-stage digital growth framework.

### Stage 1 — Get Discovered

Help potential customers discover your business through:

- Local SEO
- Google Search
- Google Maps
- Relevant website content
- Business directory listings

### Stage 2 — Build Credibility

Make a strong impression through:

- Professional website design
- Consistent branding
- Customer reviews
- Project portfolios
- Clear service information

### Stage 3 — Convert Interest

Make it easier for prospective customers to take action through:

- Clear calls to action
- Quote request forms
- Mobile-friendly design
- Improved website navigation
- Conversion-focused layouts

### Stage 4 — Grow Your Business

Support ongoing growth through:

- Continued SEO improvements
- Strategic content creation
- Performance monitoring
- Website optimization
- Ongoing digital presence improvements

Display this framework using a visually engaging, responsive design consistent with the existing website.

## 9. Services Overview Section

Create or revise the homepage services section.

The section should communicate that our services work together as part of a broader digital growth strategy.

### Website Design & Development

Professional, conversion-focused websites that showcase your work, communicate your services and make it easier for customers to contact you.

### Local SEO

Improve your business's visibility in relevant local searches and help search engines understand your services and service areas.

### Google Business Profile Optimization

Strengthen your presence across Google Search and Google Maps with accurate business information, relevant services, photos and ongoing profile improvements.

### Content & Blog Marketing

Create useful, relevant content that answers customer questions, demonstrates expertise and supports organic search visibility.

### Branding & Visual Identity

Build a consistent, recognizable and professional brand that inspires customer confidence.

### Website Optimization

Improve the performance, usability, search visibility and conversion potential of existing websites without necessarily rebuilding them.

### Business Directory Listings

Improve the accuracy and consistency of business information across relevant online platforms and directories.

Each service card should include:

- A relevant icon.
- A clear benefit-driven title.
- Concise supporting copy.
- A link to its dedicated service page.
- Consistent visual styling.
- Appropriate hover and focus interactions.

## 10. Already Have a Website Section

This is a critical addition to the website.

Create a prominent homepage section specifically targeting business owners who already have websites.

**Headline:**

Already Have a Website? Let's Make It Work Harder for Your Business.

**Supporting copy:**

Having a website is one thing. Having a website that potential customers can actually find is another.

You don't necessarily need to start from scratch.

At WebConvertPro, we help businesses identify opportunities to improve their existing online presence through local SEO, Google Business Profile optimization, strategic content, website performance improvements and conversion optimization.

Our goal isn't to sell you a new website if you don't need one. It's to help you get more value from the online presence you've already invested in.

**CTA:**

Discover My Online Growth Opportunities

Visually distinguish this section from the website design service offering.

Make it clear that a business can work with WebConvertPro without purchasing a new website.

## 11. Lead Generation Strategy

Transition the primary website-wide lead generation offer from a Free Website Preview to a Free Online Visibility Assessment.

Before publishing the new offer, ensure the assessment process and form submission workflow are operational.

### Primary Offer: Free Online Visibility Assessment

The assessment may include:

- Existing website review.
- Local search visibility review.
- Google Business Profile review.
- Competitor visibility comparison.
- Website usability review.
- Branding and online consistency review.
- Content opportunities.
- Search optimization opportunities.
- Personalized recommendations.

Only advertise assessment deliverables that WebConvertPro can realistically provide.

### Secondary Offer: Free Personalized Website Preview

Preserve the existing website preview offer.

Position it specifically for businesses that:

- Need their first website.
- Have an outdated website.
- Are considering a redesign.
- Want to see a proposed homepage before committing.

Do not eliminate existing website preview functionality.

Both offers should have clear conversion paths.

Suggested routes, if compatible with the existing architecture:

- /free-visibility-assessment
- /free-website-preview

Preserve existing URLs and redirect them appropriately if necessary.

## 12. Visibility Assessment Form

Create a professional, easy-to-complete lead generation form.

Suggested fields:

- Full name
- Business name
- Email address
- Phone number
- Business industry
- Primary service location
- Existing website URL, if applicable
- Whether the business has a Google Business Profile
- Primary business objective
- Additional information, optional

For the primary business objective, provide options such as:

- Get more customers
- Improve Google rankings
- Increase website traffic
- Improve Google Maps visibility
- Build a new website
- Redesign an existing website
- Improve branding
- Generate more quote requests
- Not sure — I need recommendations

Use conditional fields where appropriate.

Do not require an existing website URL from businesses that do not have a website.

Keep the form simple and mobile-friendly.

Preserve and reuse existing email delivery, database, CRM or form handling infrastructure where possible.

Implement:

- Client-side and server-side validation.
- Clear error messages.
- Loading states.
- Successful submission confirmation.
- Spam protection.
- Accessible field labels.
- Secure handling of user information.
- Appropriate privacy and consent language.

Never expose API keys or credentials in client-side code.

Do not simulate successful submissions if no functional backend exists.

## 13. Dedicated Service Pages

Create or update dedicated pages for all core services.

Suggested URL structure:

- /services
- /services/website-design
- /services/local-seo
- /services/google-business-profile
- /services/content-marketing
- /services/branding
- /services/website-optimization
- /services/business-directory-listings

Adapt these routes to the current project architecture rather than unnecessarily replacing existing indexed URLs.

Each service page should include:

1. Unique H1 heading.
2. Benefit-driven hero section.
3. Relevant customer pain points.
4. Explanation of the service.
5. Benefits for home improvement businesses.
6. Overview of what the service includes.
7. Explanation of our approach.
8. Relevant examples or verified portfolio work, where available.
9. Service-specific FAQs.
10. Related services.
11. Relevant industry links.
12. Relevant location links.
13. Strong conversion-focused CTA.
14. Unique SEO title and meta description.
15. Appropriate structured data where applicable.

Avoid thin, generic or duplicated content.

Each service page should satisfy a distinct search intent.

## 14. Industries Pages

Create or update a central industries page and dedicated industry landing pages.

Suggested routes:

- /industries
- /industries/roofing
- /industries/renovations
- /industries/landscaping
- /industries/general-contractors
- /industries/painting
- /industries/flooring
- /industries/plumbing
- /industries/hvac
- /industries/electrical
- /industries/home-improvement

Each industry page should communicate a genuine understanding of that industry's customer acquisition challenges.

For example, roofing companies may need visibility for roof replacements, roof repairs and local roofing searches.

Landscaping businesses may benefit from showcasing completed projects, seasonal services and service areas.

Renovation companies may need strong project portfolios, credibility and relevant service content.

Create unique, helpful content for each industry.

Include relevant service recommendations, FAQs and internal links.

Do not simply replace the industry name within identical page templates.

## 15. Locations Pages

Create or revise a central Locations page.

Suggested heading:

Digital Growth Solutions for Home Improvement Businesses Across the GTA and Durham Region.

Suggested URL structure:

- /locations
- /locations/toronto
- /locations/pickering
- /locations/ajax
- /locations/whitby
- /locations/oshawa
- /locations/scarborough
- /locations/markham
- /locations/vaughan
- /locations/richmond-hill
- /locations/mississauga
- /locations/brampton
- /locations/durham-region
- /locations/greater-toronto-area

Preserve existing relevant location pages.

Only publish pages for genuine service areas with useful, differentiated content. Keep unconfirmed locations configurable or unpublished until approved.

Each location page should include:

- Unique location-specific H1.
- Relevant introduction.
- Digital marketing services available to businesses in that area.
- Local customer acquisition challenges.
- Relevant local business context.
- Website design services.
- Local SEO services.
- Google Business Profile optimization.
- Relevant industry information.
- Location-specific FAQs.
- Nearby service area links.
- Relevant internal service links.
- Visibility assessment CTA.
- Unique metadata.

Example H1:

Digital Marketing & SEO for Contractors in Pickering

Example supporting headline:

Helping Pickering Businesses Get Found, Build Trust and Generate More Opportunities.

Do not fabricate local market statistics, testimonials, office addresses, business relationships or completed projects.

Do not create hundreds of low-value location and keyword combination pages.

Use a scalable architecture so additional legitimate locations can be added easily.

## 16. Portfolio & Case Studies

Preserve all genuine existing portfolio projects.

Improve their presentation to demonstrate more than visual website design.

Where supported by actual project information, explain:

- The client's business.
- Their original challenges.
- The services provided.
- The reasoning behind the strategy.
- Website improvements.
- Search optimization improvements.
- Branding improvements.
- Conversion improvements.
- Verified results.

Clearly distinguish between:

- Real client projects.
- Concept designs.
- Demonstration websites.
- Illustrative redesigns.

Never invent performance statistics, testimonials, client names or project results.

If verified traffic, ranking or conversion data is unavailable, focus on the work performed and its intended objectives.

## 17. About Page

Reposition the About page around our mission of helping local businesses grow.

Suggested positioning:

We believe great businesses deserve to be discovered.

WebConvertPro was created to help contractors and home improvement businesses build stronger digital foundations, become more visible online and create more opportunities to connect with potential customers.

We combine website design, search optimization, content and branding to help businesses establish an online presence that supports their growth.

Preserve genuine founder information, company history and existing verified credentials.

Do not fabricate team members, experience, certifications or company achievements.

## 18. Blog & Resource Centre

Position the blog as an educational resource for contractors and home improvement business owners.

Create relevant content categories:

- Local SEO
- Website Design
- Google Business Profile
- Digital Marketing
- Branding
- Lead Generation
- Website Optimization
- Business Growth

Suggested future article topics:

- Why Your Contractor Website Isn't Generating Leads
- How Roofing Companies Can Improve Their Local SEO
- How to Make Your Business Easier to Find on Google
- Google Business Profile Optimization for Contractors
- Why Contractors Need More Than Just a Website
- How Landscaping Businesses Can Improve Their Online Visibility
- Website Redesign vs Website Optimization
- How Online Reviews Influence Customer Decisions
- How Contractors Can Reduce Their Reliance on Referrals
- Why Service Area Pages Matter for Local Businesses

Preserve existing published articles.

Create a scalable blog architecture with categories, breadcrumbs, related articles, metadata and appropriate internal linking.

Do not automatically publish placeholder articles or mass-produced, low-quality content.

## 19. Frequently Asked Questions

Create or update the homepage FAQ section.

Include questions such as:

- Do I need a new website to work with WebConvertPro?
- Can you improve my existing website?
- What is local SEO?
- Can you help my business appear on Google Maps?
- What is included in the free visibility assessment?
- Do you specialize in home improvement businesses?
- What areas do you serve?
- How long does SEO take to produce results?
- Can you guarantee first-page Google rankings?
- Do you offer ongoing digital marketing services?
- Can I purchase individual services?
- Do you still offer free website previews?
- How do I get started?

Provide clear, concise and accurate answers.

Explain that SEO outcomes depend on competition, website condition, location, relevance and other factors.

Never guarantee specific rankings, traffic increases or lead volumes.

## 20. Homepage Layout

Use the following proposed homepage section order:

1. Navigation
2. Hero section
3. VSL section
4. Customer pain points
5. WebConvertPro Growth Framework
6. Services overview
7. Already Have a Website section
8. Portfolio and verified case studies
9. Industries served
10. Locations served
11. Free Online Visibility Assessment
12. Testimonials, only if genuine and available
13. Frequently asked questions
14. Final CTA
15. Footer

Adapt the order where necessary to improve usability and conversion flow.

Avoid unnecessarily long, repetitive sections.

Every section must have a distinct purpose.

## 21. Footer

Revise the footer to reinforce the new brand positioning and improve internal linking.

Include:

- Company logo.
- Brand tagline.
- Short company description.
- Core services.
- Industries served.
- Locations served.
- Portfolio.
- Blog.
- About.
- Contact.
- Free Visibility Assessment.
- Free Website Preview.
- Privacy Policy.
- Terms and Conditions.
- Genuine contact information.
- Existing social media links.

Organize links into readable columns.

Ensure the footer works well on mobile devices.

Do not invent business addresses, phone numbers, email addresses or social media profiles.

## 22. Website-Wide SEO Optimization

Implement a comprehensive SEO review and improvements across the website.

### Homepage SEO Title

Digital Marketing & SEO for Contractors | WebConvertPro

### Homepage Meta Description

WebConvertPro helps contractors and home improvement businesses get found online through professional websites, local SEO, Google Business Profile optimization and branding.

### Target Search Themes

Optimize relevant pages around natural search themes such as:

- Digital marketing for contractors
- SEO for contractors
- Website design for contractors
- Local SEO for home improvement businesses
- SEO for roofing companies
- Digital marketing for landscapers
- Google Business Profile optimization
- Contractor website optimization
- Digital marketing for renovation companies
- Local business visibility
- Digital marketing for home improvement businesses

Treat these as proposed keyword themes rather than verified keyword research.

Use keywords naturally.

Avoid keyword stuffing.

### Technical SEO Requirements

Review and improve:

- Unique page titles.
- Unique meta descriptions.
- Heading hierarchy.
- Semantic HTML.
- Canonical URLs.
- Indexability.
- XML sitemap.
- Robots.txt.
- Open Graph metadata.
- Social sharing metadata.
- Descriptive image alt text.
- Internal linking.
- Breadcrumb navigation.
- Clean URL structures.
- Broken links.
- Redirect management.
- Duplicate content.
- Mobile responsiveness.
- Core Web Vitals.
- Page loading performance.
- Image optimization.

Ensure public content can be discovered and understood by search engine crawlers.

If the project relies heavily on client-side rendering, evaluate whether the existing framework supports appropriate server-side rendering or static generation.

Do not migrate frameworks unnecessarily.

## 23. Structured Data

Implement valid, relevant JSON-LD structured data where appropriate.

Consider:

- Organization
- WebSite
- WebPage
- Service
- BreadcrumbList
- Article or BlogPosting
- LocalBusiness, only when supported by accurate business information
- FAQPage, where appropriate

Use only factual business details.

Do not fabricate review ratings or aggregate ratings.

Do not create fake LocalBusiness entities for every service area.

Do not assume structured data guarantees enhanced Google search results.

Ensure structured data accurately reflects visible page content.

## 24. Search Engine and AI Discoverability

Improve the website's content architecture so search engines and AI-powered discovery systems can more easily understand:

- Who WebConvertPro is.
- What services WebConvertPro provides.
- Which industries WebConvertPro specializes in.
- Which geographic areas WebConvertPro serves.
- What problems WebConvertPro solves.
- How businesses can contact WebConvertPro.

Use clear entity naming, descriptive headings, semantic content, consistent business information and meaningful internal linking.

Prioritize genuinely useful content written for business owners.

Avoid unsupported claims about manipulating algorithms or guaranteeing visibility in AI-generated recommendations.

## 25. Internal Linking Strategy

Establish meaningful connections between services, industries, locations and blog articles.

For example:

A roofing industry page should link to relevant services such as local SEO, website design and Google Business Profile optimization.

A Pickering location page should link to relevant services and industries.

A local SEO service page should link to useful blog articles and appropriate location pages.

Blog articles should link to relevant services where contextually appropriate.

Include breadcrumb navigation on deeper pages.

Avoid excessive, repetitive or unnatural keyword-rich links.

## 26. Conversion Rate Optimization

Review every page from a potential customer's perspective.

Ensure users can quickly understand:

- What WebConvertPro does.
- Who WebConvertPro helps.
- How WebConvertPro can support business growth.
- Whether they need a new website.
- What the next step is.
- How to contact the company.

Implement consistent primary and secondary CTA styling.

Use benefit-driven CTA language.

Preferred primary CTAs:

- Get My Free Visibility Assessment
- Discover My Growth Opportunities
- Improve My Online Presence
- Get Found by More Customers

Preferred secondary CTAs:

- Explore Our Services
- View Our Work
- Request a Free Website Preview
- Learn More

Keep the primary conversion action consistent.

Consider a tasteful mobile CTA where appropriate, without obstructing content or navigation.

Avoid intrusive popups, fabricated urgency and misleading sales tactics.

## 27. Analytics and Conversion Tracking

Preserve existing analytics integrations.

Where analytics infrastructure already exists, review tracking for:

- Visibility assessment CTA clicks.
- Form starts.
- Successful assessment submissions.
- Website preview requests.
- Phone number clicks.
- Email clicks.
- Contact form submissions.
- Service page visits.
- Industry page visits.
- Location page visits.
- VSL engagement, if technically supported.

Track actual successful conversions rather than button clicks alone.

Respect applicable privacy and consent requirements.

Do not invent analytics IDs or install unnecessary tracking scripts.

## 28. UI/UX Design Direction

Maintain a premium digital agency appearance.

The website should feel:

- Professional
- Modern
- Trustworthy
- Established
- Strategic
- Clean
- Conversion-focused
- Easy to navigate

Preserve existing branding and successful design elements.

Improve where necessary:

- Typography hierarchy.
- Section spacing.
- Visual consistency.
- Button styling.
- Service cards.
- Navigation dropdowns.
- Mobile layout.
- Content readability.
- Visual storytelling.
- Icon consistency.
- Form design.
- Hover and focus states.

Avoid excessive animations, unnecessary gradients, overcrowded layouts and generic template-like design.

Use animations sparingly and respect reduced-motion preferences.

Ensure all important text remains readable and accessible.

## 29. Performance and Accessibility

Optimize the website for desktop, tablet and mobile devices.

Review:

- Responsive layouts.
- Mobile navigation.
- Touch target sizes.
- Colour contrast.
- Keyboard navigation.
- Accessible form labels.
- Focus indicators.
- Semantic landmarks.
- Image dimensions.
- Lazy loading below-the-fold images.
- Font loading.
- JavaScript bundle size.
- Layout shifts.
- Loading states.
- Error handling.

Prioritize fast loading times and a smooth browsing experience.

Avoid introducing unnecessary dependencies.

## 30. Code Quality and Architecture

Follow the existing project's coding conventions.

Where practical:

- Reuse shared components.
- Centralize service information.
- Centralize industry information.
- Centralize location data.
- Centralize brand messaging and CTA configuration.
- Reuse page templates without duplicating content.
- Maintain modular architecture.
- Keep metadata configurable per page.
- Maintain type safety where applicable.
- Remove genuinely unused code only after verifying dependencies.
- Keep future service and location additions straightforward.

Create reusable components for:

- Page heroes
- Service cards
- Industry cards
- Location cards
- CTA sections
- Breadcrumbs
- FAQs
- Related services
- Lead generation forms
- SEO metadata
- Structured data

Do not overwrite unrelated user changes.

Do not modify production credentials or environment variables.

Do not deploy to production without explicit approval.

## 31. Implementation Priorities

Complete the work in logical phases.

### Phase 1 — Core Repositioning

- Audit the codebase.
- Update brand messaging.
- Update navigation.
- Revise homepage.
- Update VSL section.
- Introduce the growth framework.
- Add the Already Have a Website section.
- Update primary CTAs.
- Preserve the free website preview.

### Phase 2 — Website Architecture

- Update service pages.
- Update industry pages.
- Implement the Locations navigation.
- Create or improve location pages.
- Update About page.
- Improve portfolio.
- Update footer.
- Improve blog architecture.

### Phase 3 — Lead Generation

- Implement the visibility assessment funnel.
- Connect forms to existing infrastructure.
- Add validation and success states.
- Review conversion paths.
- Preserve existing contact and website preview functionality.

### Phase 4 — SEO and Performance

- Update metadata.
- Implement appropriate structured data.
- Improve internal linking.
- Update sitemap and robots configuration.
- Review redirects.
- Optimize page performance.
- Improve accessibility.

### Phase 5 — Quality Assurance

- Run existing tests.
- Run linting.
- Run type checking where applicable.
- Run the production build.
- Check all navigation links.
- Test dropdown menus.
- Verify all routes.
- Test responsive layouts.
- Test form validation and submission using safe test methods.
- Check for browser console errors.
- Review metadata and structured data.
- Confirm no existing functionality has been broken.

Fix issues discovered during implementation.

## 32. Final Deliverables

Do not simply provide recommendations or describe what should be changed.

Implement the changes directly in the existing codebase.

Make reasonable implementation decisions based on the current architecture and existing design system.

Where information is missing, use safe configurable placeholders or preserve existing functionality. Clearly identify anything that requires business owner verification before publication.

After implementation, provide a comprehensive summary containing:

- Changes implemented.
- Files created.
- Files modified.
- New pages and routes.
- Updated navigation.
- SEO improvements.
- Conversion improvements.
- Performance improvements.
- Accessibility improvements.
- Test and build results.
- Any existing functionality preserved.
- Any limitations or unresolved issues.
- Any configuration required.
- Any business information requiring confirmation.
- Any remaining recommendations.

The finished website should communicate one cohesive message:

WebConvertPro is not simply a website design company.

WebConvertPro helps contractors and home improvement businesses become easier to discover, more credible online and better positioned to generate new business opportunities.

Every page, service, navigation item, call to action and piece of content should support that mission.

Our ultimate brand message is:

**WebConvertPro**

**Get Found. Get Trusted. Get More Business.**

Begin by auditing the existing repository, then proceed with implementation.
