# Phase 8 — Google Calendar & consultation booking

## What already existed (no integration needed)
`site.calendarUrl` already links to a real Google Calendar **Appointment Schedule** page
(`https://calendar.app.google/qYg6icqLKNFo5WUJ9`), which natively handles: availability, America/
Toronto timezone, meeting duration/buffers, booking confirmation emails, rescheduling, cancellation,
and a Google Meet link per booking — all without any API work, confirmed by inspecting a real test
booking's data (see below). This was correctly identified as "evaluate whether existing tools
already cover this" before building anything new, per the brief's own instruction.

## What this phase added: CRM auto-update on booking
A real OAuth2 integration (not a simple API key — Calendar access requires user consent):

1. **Google Cloud project** created by the account owner, Calendar API enabled, OAuth consent
   screen in Testing mode (avoids Google's verification review, fine for single-user internal use).
2. **OAuth client** (type: Web application, redirect `http://localhost:53682/oauth2callback`).
3. **One-time authorization**: `scripts/google-oauth-setup.mjs` ran a local listener, the account
   owner approved access in their own browser, the script exchanged the code for a refresh token.
   Stored as `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` in Vercel
   (Production/Preview/Development) and locally — never printed to any terminal output.
4. **`api/check-bookings.js`** — a Vercel Cron job (`vercel.json`, daily, `CRON_SECRET`-protected
   using Vercel's own documented auto-injected-header convention) that:
   - Lists calendar events updated in the last 26 hours (safety margin over the daily cadence).
   - Filters for real Appointment Schedule bookings using
     `extendedProperties.shared["goo.createdBySet"] === "default_cita"` — a marker read directly
     off a real test booking's API response, not assumed from documentation (none exists for this).
   - Parses the booker's name/email directly out of the booking's own description field (also
     confirmed from the real test booking, not guessed).
   - Creates-or-updates the matching Brevo contact (`CONSULTATION_STATUS: "booked"`,
     `LEAD_STATUS: "Consultation Booked"`, added to the **Consultation Leads** list) — upsert, not
     update-only, since a real test run showed someone can reach the public booking page directly
     without ever having submitted a website form first, meaning no prior contact may exist yet.

## Verified live, twice
1. Made one real test booking through the actual public booking page → confirmed the job correctly
   found it, parsed it, and created the right Brevo contact with the right attributes and list.
2. Re-ran after deleting the test booking and test contact → confirmed it correctly reports zero
   matches, no false positives.
3. Confirmed the auth check actually rejects requests with no/wrong secret (401).

## Known limitation, stated plainly
Does **not** move a CRM deal to a "Consultation Booked" pipeline stage — that stage doesn't exist
yet in Brevo (it's one of the stages that needs manual adding, per `brevo-crm.md`). Revisit once
that stage exists and has a real id. Contact-level attributes are set regardless, so the
information isn't lost, just not reflected on the pipeline board yet.

## Daily cadence, not real-time
Vercel's Hobby plan allows cron jobs at most once per day (confirmed against Vercel's own docs,
not assumed) — a booking is reflected in the CRM within 24 hours, not instantly. Acceptable for
this use case; would need a paid Vercel plan for finer-grained scheduling.
