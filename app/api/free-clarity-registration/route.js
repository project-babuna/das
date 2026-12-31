import { NextResponse } from "next/server";
import { queueConversion } from "@/lib/platformConversions";
import { isIP } from "node:net";
import { campaignFields } from "@/src/lib/marketing-attribution";
import { getFreeClaritySession } from "@/app/free-startup-and-business-clarity-session/session";
import { FREE_CLARITY_CAPTCHA_ACTION } from "@/lib/freeClarityCaptcha";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabaseAdmin";

function reply(status) {
  return new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
}

function metaCookie(request, name) {
  const value = request.cookies.get(name)?.value;
  return value && value.length <= 1024 && /^[!-~]+$/.test(value) ? value : undefined;
}

async function verifyCaptcha(token, secret, hostname) {
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("CAPTCHA verification unavailable");
  const result = await response.json();
  if (result["error-codes"]?.includes("internal-error")) {
    throw new Error("CAPTCHA verification unavailable");
  }
  return result.success === true && result.action === FREE_CLARITY_CAPTCHA_ACTION && result.hostname === hostname;
}

export async function POST(request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("content-type") !== "application/json") return reply(400);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 8192) return reply(413);
    body = JSON.parse(raw);
  } catch {
    return reply(400);
  }

  const field = key => typeof body?.[key] === "string" ? body[key].trim() : "";
  const name = field("name");
  const email = field("email").toLowerCase();
  const profession = field("profession");
  const phone = field("mobile");
  if (!name || name.length > 100 || !profession || profession.length > 100 ||
      !/^[6-9]\d{9}$/.test(phone) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply(422);
  }

  const clientIp = getClientIp(request);
  if (!rateLimit({
    key: "free-clarity:register:" + clientIp,
    limit: 10,
    windowMs: 600000,
  }).allowed) return reply(429);

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || !isSupabaseConfigured()) return reply(503);

  const token = field("captchaToken");
  if (!token || token.length > 2048) return reply(403);

  const session = getFreeClaritySession();
  if (field("sessionStartsAt") !== session.startsAt) {
    return NextResponse.json({ session }, {
      status: 409,
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    if (!await verifyCaptcha(token, secret, new URL(request.url).hostname)) return reply(403);
    const consent = request.cookies.get("das_marketing")?.value === "yes";
    const attribution = consent ? campaignFields(body.attribution) : {};
    const capturedAt = body.attribution?.captured_at;
    if (consent && typeof capturedAt === "string" && capturedAt.length === 24 && Number.isFinite(Date.parse(capturedAt))) {
      attribution.captured_at = new Date(capturedAt).toISOString();
    }
    const { data: registrationId, error } = await supabaseAdmin.rpc("book_offering", {
      p_offering: "free_clarity_session",
      p_start: session.startsAt,
      p_contact: { phone: "+91" + phone, name, email, role: profession },
      p_auth: null,
      p_attribution: {
        ...attribution,
        source_page: "/free-startup-and-business-clarity-session",
        ...(consent && {
          marketing_consent_at: new Date().toISOString(),
          meta_fbp: metaCookie(request, "_fbp"),
          meta_fbc: metaCookie(request, "_fbc"),
          client_user_agent: request.headers.get("user-agent")?.slice(0, 1000),
          client_ip_address: isIP(clientIp) ? clientIp : null,
        }),
      },
    });
    if (error) return reply(503);

    const created = typeof registrationId === "string" && registrationId.length > 0;
    if (created && consent) await queueConversion("Lead", { id: registrationId });
    return NextResponse.json({
      success: true,
      created,
      ...(created && { metaEventId: `free_clarity_registration_${registrationId}` }),
    }, {
      status: created ? 201 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return reply(503);
  }
}
