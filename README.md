# DreamAndScale

DreamAndScale provides live business clarity sessions, assessments, self-paced learning and mentorship.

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
- `/clarity-session-v2` - Alternate entry to the same paid session
- `/free-startup-and-business-clarity-session` - Free weekly session
- `/dashboard` - Learner login, programs and activity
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

## Customer platform rollout

Deploy the schema **before** deploying the new registration, assessment, checkout and dashboard routes. Test on a staging copy with Razorpay test keys and a dedicated Supabase project first.

1. Back up the database. Confirm the eight existing operational tables and the payment amount, currency and Razorpay reference columns are present. Check `database/review_app_schema.sql` for access by other clients. The platform migration enables RLS and revokes direct browser access on **all eight existing tables** and the new tables. Admin and learner routes use server credentials after their own checks.
2. Apply `database/free_clarity_leads.sql`. Verify the existing email, WhatsApp, mentor, active viewer and Meta schemas. If missing, install `database/email_logs.sql`, `database/whatsapp_logs.sql`, `database/mentor_applications.sql`, `database/active_page_viewers.sql`, `database/meta_conversion_events.sql` and `database/meta_purchase_match_quality.sql`. Apply `database/pause_meta_event_queue.sql` to disable the legacy Purchase trigger. Then apply `database/customer_platform.sql`. It seeds four offerings with prices in paise, plus one introductory exercise per premium program. Reruns preserve catalog edits.
3. Enable Supabase email sign-in and new signups. Configure SMTP and Auth rate limits. Include `{{ .Token }}` in the confirmation and magic link templates for new and returning users. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` before building. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Configure production edge rate limits in addition to the per-instance API limits.
4. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and a separate `RAZORPAY_WEBHOOK_SECRET`. Send `payment.captured`, `order.paid`, `payment.failed` and `refund.processed` to `/api/razorpay-webhook`. Verify capture is enabled. Configure a random `CRON_SECRET` of at least 32 characters. The daily Vercel job at `/api/cron/payment-reminders` also retries up to 20 pending fulfillments and 10 eligible conversion events. Monitor `payments.fulfillment_pending` and both notification logs. A full refund removes access unless another successful charge covers the registration.
5. In a disposable test database, run `tests/customer_platform.sql` as postgres. It uses synthetic data and rolls back. Test the two guest paths, both premium purchases, interrupted checkout, webhook replay, refunds and sign-in at `/dashboard` with a second account to check isolation before enabling real payments.

### Ongoing operations

- Manage availability and checkout prices in `offerings`. Update public price copy and reminder prices when changing the catalog. Add approved program content to `learning_resources` with a unique position per program. Only published lessons are visible to active, unexpired enrollments. The starter exercises do not constitute the full curriculum.
- The server calculates each session time and creates its `offering_sessions` row at first booking. You can pre-create the matching offering and start time to set capacity and an HTTPS meeting link. Pending paid bookings reserve capacity. Review abandoned reservations before closing or cancelling them. Record attendance by registration UUID in `attendance` as `attended`, `absent` or `cancelled`. Leave unknown attendance unset.
- Existing leads, assessment messages, payments and Razorpay references remain intact. Run `database/review_customer_history.sql` for aggregate conflicts and a rollback-only purchase mapping template. Verify ownership, the exact capture, refund history and the original session independently before approving any mapping. Keep evidence and approvals in a restricted support record. Unmapped purchases stay outside the learner dashboard. Review legacy assessment formats before importing them.
- For an email change, verify control of the original account and the new address through support and Supabase Auth. Check for conflicts, retain the same Auth UUID, and update the matching profile email in a reviewed transaction. If the customer lost access, require independent ownership evidence. Ambiguous accounts need manual review. Never transfer a purchase based only on a matching contact field.

## Marketing measurement

Google tags, Pixel initialization and campaign storage require the visitor’s measurement choice. The browser keeps the latest tagged campaign for 30 days. A registration and a later order hold separate snapshots. Review server-side retention, log access and deletion procedures before enabling production tracking. Changing the preference on the privacy page controls future capture.

Server conversions are off by default. To enable them, check `claim_meta_conversion`, configure `META_DATASET_ID` or `NEXT_PUBLIC_META_PIXEL_ID` and `META_CAPI_ACCESS_TOKEN`, then set `PLATFORM_META_EVENTS=true` in production only. Keep the old SQL trigger disabled. Only new consented events marked `platform_event` are eligible for automatic retry. For GTM deduplication, map the free registration to Meta Lead with `registration_event_id`. Purchase is sent server-side after verified capture using `purchase_<razorpay_order_id>`. Check existing GTM tags for duplicates before enabling delivery.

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

When measurement is allowed and Supabase inserts a new booking, the form pushes `generate_lead` to `window.dataLayer`
with `lead_type: free_clarity_session` and a stable `registration_event_id`.
Repeat bookings still show confirmation without pushing another event.
To use this event in GTM, create a Custom Event trigger for `generate_lead`
and filter on the `lead_type` data layer variable. The push itself sends
no event to Meta.

For Free Clarity ads, include these dynamic values in the Meta ad’s URL parameters
alongside your existing UTMs:

```text
campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
```

The Free Clarity CSV includes each ID alongside the campaign label. Import the ID
columns as text to preserve every digit, then match them to the corresponding
IDs in your Meta spend report. An empty ID means it was unavailable.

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
