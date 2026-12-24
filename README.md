# DreamAndScale

DreamAndScale is a Next.js website for an independent business-clarity program.

## Tech Stack

- Next.js 14
- React 18
- CSS modules via global stylesheet
- Static assets served from `public/assets`

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
npm run start
```

## Routes

- `/` - DreamAndScale homepage
- `/clarity-session` - Live Business Clarity Session landing page
- `/full-program` - Self-paced core program
- `/learn-with-mentorship` - Mentorship program
- `/business-readiness-assessment` - Free assessment tool

## Vercel Deployment

Use this folder as the Vercel project root:

```text
/Users/agastyapandey/Dev/Projects/me/www/DS5
```

Vercel will detect Next.js automatically and use:

- Build command: `npm run build`
- Output: Next.js default

## Meta tracking reset

The Production layout still initializes the Meta Pixel using `NEXT_PUBLIC_META_PIXEL_ID`
or the existing fallback ID. The app sends no browser tracking events and no
Conversions API events during the reset. Keep the Meta dataset and access token
in Vercel for the replacement setup. Google Analytics and Google Tag Manager
still load in Production.

If the earlier Meta SQL setup is installed, run `database/pause_meta_event_queue.sql`
to stop new Purchase events from entering the outbox. Existing event records
are kept. Leave the Meta retry job disabled until the replacement configuration
defines how to handle older queued events. Check Google Tag Manager separately
for any Meta tags and publish any changes made there.

## WhatsApp Payment Confirmation

Successful Razorpay payments can send a Meta WhatsApp Cloud API utility-template message with the branded PDF receipt attached. Add these server-side Vercel environment variables:

```text
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_PAYMENT_SUCCESS_TEMPLATE
WHATSAPP_TEMPLATE_LANGUAGE_CODE=en
WHATSAPP_GRAPH_API_VERSION=v23.0
WHATSAPP_DEFAULT_COUNTRY_CODE=91
```

Run `database/whatsapp_logs.sql` once in the Supabase SQL editor before enabling the variables. The log makes payment notifications idempotent when both Razorpay verification and webhook callbacks run.

The approved Meta utility template must use a **document header** and four positional body variables in this order:

```text
Hi {{1}}, your payment of {{2}} for {{3}} was successful.
Your registration is confirmed. Receipt {{4}} is attached for your records.
```

Suggested template name: `payment_success_with_receipt`. Keep the configured template language identical to the approved template language.

## Mentor Headshots with Cloudinary

The `/mentor-details` page uploads headshots directly from the browser to Cloudinary using a
short-lived server-generated signature. The application data and Cloudinary asset references are
then stored in the Supabase `mentor_applications` table.

Add these server-side environment variables locally and in Vercel:

```text
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Do not expose `CLOUDINARY_API_SECRET` to browser code. Run
`database/mentor_applications.sql` once in the Supabase SQL editor before accepting submissions.
Mentor headshots use Cloudinary's `authenticated` delivery type; the admin dashboard generates
five-minute signed preview and download links.

## Project Structure

```text
app/
  layout.jsx
  page.jsx
  globals.css
public/
  assets/
    business-system-hero.png
```

## Free Startup and Business Clarity Session

The landing page is at `/free-startup-and-business-clarity-session`. Apply the
updated `database/free_clarity_leads.sql` in Supabase before deploying the
registration form, even if you previously ran the migration. The form validates
the submitted details and saves the registration in `leads` without sending
an SMS. New registrations have no mobile verification timestamp.

The leads migration also enables weekly bookings. The session runs Sundays at
7:00 PM IST. At 12:00 AM IST on Sunday, registration opens for the following
Sunday. New registrations are linked to the session they booked, with one
signup per mobile number per session. The Free Clarity admin view and CSV show
the session date for these registrations.

Reapply the leads migration to enable the registration event. After Supabase
inserts a new booking, the form pushes `generate_lead` to `window.dataLayer`
with `lead_type: free_clarity_session` and a stable `registration_event_id`.
Repeat bookings still show confirmation without pushing another event.
To use this event in GTM, create a Custom Event trigger for `generate_lead`
and filter on the `lead_type` data layer variable. The push itself sends
no event to Meta.

Create a Managed widget in the [Cloudflare Turnstile dashboard](https://dash.cloudflare.com/?to=/:account/turnstile).
Allow the hostnames that serve the form, including `www.dreamandscale.com`.
Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and the server-only `TURNSTILE_SECRET_KEY`
in the deployment environment before building. Use the same names in `.env.local`
for local development with a widget that allows your local hostname. The app
rejects submissions without a valid Turnstile token for the form and hostname.

After the deployment is live and the previous deployment has stopped accepting
registrations, apply `database/drop_legacy_free_clarity_registrations.sql`.
It transfers any legacy registrations, verifies the transfer, and drops the old
table in the same transaction. It preserves the first signup and latest mobile
verification timestamps for each mobile number.

Open `/admin` and select **Free Clarity** to review these registrations. The dashboard
includes the total signup count, name, email, mobile, profession, registration time,
and mobile verification time. Search by contact details or profession, filter by
registration date, sort the records, or export the filtered results as CSV. Free
registrations also appear under **Leads**. Paid checkout and payment reminders
exclude these registrations.

When a free session is scheduled, use the registration list in **Free
Clarity** to email attendees the date, time and joining link. The signup does
not send an email automatically. Dashboard dates and date filters use IST.
