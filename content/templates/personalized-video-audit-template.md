<!--
HOW TO USE THIS TEMPLATE
========================
This is the reusable template for a personalized video audit — a private page you record a
short screen-share video for and send directly to ONE prospective customer. It is never linked
from navigation, never in the sitemap, and not indexed by search engines (set automatically by
src/video-audits/video-audits.json).

To create one:
1. Copy this file into src/video-audits/<a-slug-for-this-prospect>.md
   e.g. src/video-audits/summit-roofing-ajax.md
   The slug becomes the private URL: /private/video-audit/summit-roofing-ajax/
2. Fill in every field below with real details for that one business. Delete this instruction
   block (everything between the <!-- and --> markers) before saving.
3. Upload your recorded video somewhere in src/assets/video/ (or anywhere publicly reachable) and
   set videoUrl to its path. If you don't have the video ready yet, leave videoUrl empty — the
   page will show an honest "video coming soon" placeholder instead of a broken player, same as
   the main /preview/ page does.
4. Run `npm run build`, confirm the page builds at the private URL above, then send that link
   directly to the prospect — by email, text, or DM. Do not post it publicly or link it from
   anywhere on the site.
5. The final CTA button on the page already links to /preview/ with UTM parameters tagging this
   specific prospect, so if they convert, you'll see exactly which personalized video brought
   them in.

Never fabricate findings, numbers, or claims about a business you haven't actually reviewed —
this template is for real, specific feedback on a real business's actual current website.
-->
---
title: "A quick look at [Business Name]'s website"
lede: "I recorded a short walkthrough of your current site and a couple of ideas — no pressure, just thought it might help."
businessName: "[Business Name]"
videoUrl: ""
thumbnail: ""
captionsUrl: ""
findings:
  - "[A specific, real observation about their current site — e.g. 'No click-to-call button on mobile, so a visitor has to copy your number manually.']"
  - "[Another specific observation]"
  - "[A third, if relevant — don't pad this list just to hit a number]"
---
[Optional: a short personal note in your own words, e.g. "Hey [Name], came across your business while looking at roofing companies in Ajax and wanted to share a quick thought on your site — totally no pressure either way."]
