import { NextResponse } from "next/server";
import { isIP } from "node:net";
import Razorpay from "razorpay";
import { verifiedIdentity } from "@/lib/customerAuth";
import { campaignFields } from "@/src/lib/marketing-attribution";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const RATE_LIMIT = {
  limit: 5,
  windowMs: 60 * 1000,
};

function rateLimitError() {
  return NextResponse.json(
    { success: false, message: "Too many requests. Please try again later." },
    { status: 429 }
  );
}

function cleanTrackingUrl(value, allowedOrigin) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) ||
        (allowedOrigin && url.origin !== allowedOrigin)) return null;
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const clientIp = getClientIp(request);
    const rate = rateLimit({
      key: `create-order:${clientIp}`,
      ...RATE_LIMIT,
    });

    if (!rate.allowed) {
      return rateLimitError();
    }

    const body = await request.json();
    const { lead_id } = body;

    if (!lead_id) {
      return NextResponse.json(
        { success: false, message: "lead_id is required." },
        { status: 400 }
      );
    }

    const { data: booking, error } = await supabaseAdmin.from("registrations")
      .select("id,status,offering_id,user_id,attribution,offerings(amount,currency,available,fulfillment),offering_sessions(starts_at,status)")
      .eq("lead_id", lead_id).maybeSingle();
    if (error || !booking || booking.status !== "pending" || !booking.offerings?.available ||
        booking.offerings.amount <= 0) {
      return NextResponse.json({ success: false, message: "This booking is closed or already paid. Check your dashboard or email." }, { status: 409 });
    }
    const { amount, currency, fulfillment } = booking.offerings;
    if (fulfillment === "enrollment") {
      const auth = await verifiedIdentity(request);
      const owner = auth && await supabaseAdmin.from("users").select("id")
        .eq("id", booking.user_id).eq("auth_user_id", auth.id).eq("email", auth.email).maybeSingle();
      if (!owner?.data) return NextResponse.json({ success: false, message: "Sign in with the registration email." }, { status: 403 });
    } else if (booking.offering_sessions?.status !== "scheduled" ||
               Date.parse(booking.offering_sessions.starts_at) <= Date.now()) {
      return NextResponse.json({ success: false, message: "Please select the next session." }, { status: 409 });
    }
    if (body.quoted_amount !== amount || body.quoted_currency !== currency) {
      return NextResponse.json({ success: false, message: "The price changed. Refresh before continuing." }, { status: 409 });
    }
    // Reuse a live checkout on a repeated submit. Closed and failed attempts keep their own rows.
    const { data: previous, error: lookupError } = await supabaseAdmin.from("payments")
      .select("razorpay_order_id,amount,currency,status").eq("registration_id", booking.id)
      .or("status.eq.success,and(status.eq.created,checkout_closed_at.is.null)")
      .order("status", { ascending: false })
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (lookupError) throw lookupError;
    if (previous) {
      if (previous.status === "success" || previous.amount !== amount || previous.currency !== currency) {
        return NextResponse.json({ success: false, message: "Check your existing booking before paying again." }, { status: 409 });
      }
      return NextResponse.json({ success: true,
        order: { id: previous.razorpay_order_id, amount, currency, key_id: process.env.RAZORPAY_KEY_ID },
      });
    }
    const liveTracking = process.env.VERCEL_ENV === "production";
    const clientUserAgent = request.headers.get("user-agent")?.slice(0, 1000) || null;
    const requestOrigin = new URL(request.url).origin;
    const eventSourceUrl = cleanTrackingUrl(
      body.event_source_url || request.headers.get("referer"),
      requestOrigin
    );
    const referrerUrl = cleanTrackingUrl(body.referrer_url);

    const order = await razorpay.orders.create({
      amount,
      currency,
      receipt: `das_${crypto.randomUUID()}`,
      notes: {
        lead_id,
        program_id: booking.offering_id,
      },
    });

    const { error: insertError } = await supabaseAdmin.from("payments").insert({
      lead_id,
      registration_id: booking.id,
      ...(liveTracking && {
        attribution: {
          ...campaignFields(body.attribution),
          source_page: booking.attribution?.source_page,
          marketing_measurement_at: new Date().toISOString(),
        },
        meta_fbp: request.cookies.get("_fbp")?.value?.slice(0, 200) || null,
        meta_fbc: request.cookies.get("_fbc")?.value?.slice(0, 200) || null,
        meta_deployment_environment: "production",
        meta_client_ip: isIP(clientIp) ? clientIp : null,
        meta_client_user_agent: clientUserAgent,
        meta_event_source_url: eventSourceUrl,
        meta_referrer_url: referrerUrl,
      }),
      razorpay_order_id: order.id,
      amount,
      currency,
      program_id: booking.offering_id,
      expected_amount: amount,
      expected_currency: currency,
      status: "created",
    });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ success: false, message: "Checkout already started. Please retry to resume it." }, { status: 409 });
      }
      console.error("Payment insert error:", insertError.code);
      return NextResponse.json(
        { success: false, message: "Could not save payment order." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    console.error("Create order error:", error);
    return NextResponse.json(
      { success: false, message: "Could not create payment order." },
      { status: 500 }
    );
  }
}

// Closing the modal is an observation, never proof that payment failed.
export async function PATCH(request) {
  if (request.headers.get("content-type") !== "application/json" ||
      !rateLimit({ key: "close-order:" + getClientIp(request), ...RATE_LIMIT }).allowed) {
    return rateLimitError();
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.order_id !== "string" || typeof body?.lead_id !== "string") {
    return new NextResponse(null, { status: 400 });
  }
  await supabaseAdmin.from("payments").update({ checkout_closed_at: new Date().toISOString() })
    .eq("lead_id", body.lead_id).eq("razorpay_order_id", body.order_id).eq("status", "created");
  return new NextResponse(null, { status: 204 });
}
