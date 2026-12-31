import { NextResponse } from "next/server";
import { hasProgram } from "@/lib/programs";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

import { verifiedIdentity } from "@/lib/customerAuth";
import { getClaritySession } from "@/lib/claritySchedule.mjs";
import { campaignFields } from "@/src/lib/marketing-attribution";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[6-9]\d{9}$/;
const RATE_LIMIT = {
  limit: 5,
  windowMs: 60 * 1000,
};

function cleanString(value, maxLength) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, maxLength);
}

function cleanPhone(value) {
  return cleanString(value, 20).replace(/[ ()-]/g, "").replace(/^\+91/, "");
}

function validationError() {
  return NextResponse.json(
    { success: false, message: "Please check your details and try again." },
    { status: 400 }
  );
}

function rateLimitError() {
  return NextResponse.json(
    { success: false, message: "Too many requests. Please try again later." },
    { status: 429 }
  );
}

export async function POST(request) {
  try {
    const clientIp = getClientIp(request);
    const rate = rateLimit({
      key: `register:${clientIp}`,
      ...RATE_LIMIT,
    });

    if (!rate.allowed) {
      return rateLimitError();
    }

    const body = await request.json();

    if (body?.website) {
      return NextResponse.json({ success: true });
    }

    const name = cleanString(body?.name, 80);
    const email = cleanString(body?.email, 254).toLowerCase();
    const phone = cleanPhone(body?.phone);
    const role = cleanString(body?.role, 80);
    const message = cleanString(body?.message, 1000);
    const source_page = cleanString(body?.source_page, 300);
    const interest = body?.interest ?? "clarity_session";
    if (!hasProgram(interest) || !name || !EMAIL_PATTERN.test(email) || !PHONE_PATTERN.test(phone)) {
      return validationError();
    }

    const premium = interest !== "clarity_session";
    const auth = premium ? await verifiedIdentity(request) : null;
    if (premium && auth?.email !== email) {
      return NextResponse.json({ success: false, message: "Verify your registration email first." }, { status: 401 });
    }
    const { data, error } = await supabaseAdmin.rpc("book_offering", {
      p_offering: interest,
      p_start: premium ? null : getClaritySession().dateTime,
      p_contact: { name, email, phone, role, message, source_page },
      p_auth: auth?.id ?? null,
      p_attribution: request.cookies.get("das_marketing")?.value === "yes"
        ? { ...campaignFields(body.attribution ?? body), source_page } : { source_page },
    });

    if (error) {
      if (["Session closed", "Session full"].includes(error.message)) {
        return NextResponse.json({ success: false, message: "This session is no longer available." }, { status: 409 });
      }
      console.error("Registration failed:", error.code);
      return NextResponse.json(
        { success: false, message: "Could not save registration." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      lead: { id: data },
    });
  } catch (error) {
    console.error("Register API error:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 }
    );
  }
}
