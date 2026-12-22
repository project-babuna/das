import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabaseAdmin";
import { isMissingFreeClarityColumn } from "@/lib/freeClarityStorage";

const COOKIE = "free_clarity_otp";
const path = "/api/free-clarity-registration";
const lifetime = 10 * 60;
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path,
};

function reply(status) {
  return new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
}

function signature(payload, key) {
  return createHmac("sha256", key).update("free-clarity-otp:").update(payload).digest("base64url");
}

function storeSession(response, session, key) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  response.cookies.set(COOKIE, payload + "." + signature(payload, key), {
    ...cookieOptions,
    maxAge: lifetime,
  });
}

function readSession(request, key, mobile) {
  const [payload, mac] = (request.cookies.get(COOKIE)?.value ?? "").split(".");
  if (!payload || !mac) return null;
  const actual = Buffer.from(mac);
  const expected = Buffer.from(signature(payload, key));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return session.mobile === mobile && session.expires > Date.now() ? session : null;
}

async function twoFactor(key, ...segments) {
  const endpoint = [key, "SMS", ...segments].map(encodeURIComponent).join("/");
  const response = await fetch("https://2factor.in/API/V1/" + endpoint, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 429) return { limited: true };
  if (response.status >= 500) throw new Error("2Factor unavailable");
  return response.json();
}

export async function POST(request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("content-type") !== "application/json") return reply(400);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2048) return reply(413);
    body = JSON.parse(raw);
  } catch {
    return reply(400);
  }

  const field = key => typeof body?.[key] === "string" ? body[key].trim() : "";
  const name = field("name");
  const email = field("email").toLowerCase();
  const profession = field("profession");
  const phone = field("mobile");
  const code = field("code");
  const send = body?.action === "send";

  if (!name || name.length > 100 || !profession || profession.length > 100 ||
      !/^[6-9]\d{9}$/.test(phone) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      (!send && (body?.action !== "verify" || !/^\d{4,6}$/.test(code)))) return reply(422);

  const key = process.env.TWO_FACTOR_API_KEY?.trim();
  if (!key || !isSupabaseConfigured()) return reply(503);

  const mobile = "+91" + phone;
  const allow = (scope, limit, windowMs) => rateLimit({
    key: "free-clarity:" + scope,
    limit,
    windowMs,
  }).allowed;

  if (!allow("ip:" + getClientIp(request), 30, 600000)) return reply(429);

  try {
    if (send) {
      if (!allow("cooldown:" + mobile, 1, 60000) || !allow("send:" + mobile, 5, 3600000)) return reply(429);

      let { error } = await supabaseAdmin.from("leads").select("free_clarity_verified_at").limit(0);
      if (isMissingFreeClarityColumn(error)) {
        ({ error } = await supabaseAdmin.from("free_clarity_registrations").select("mobile").limit(0));
      }
      if (error) return reply(503);

      const result = await twoFactor(key, "91" + phone, "AUTOGEN");
      if (result.limited) return reply(429);
      if (result.Status !== "Success" || !/^[a-z0-9-]{10,100}$/i.test(result.Details ?? "")) return reply(503);

      const response = reply(204);
      storeSession(response, { id: result.Details, mobile, expires: Date.now() + lifetime * 1000 }, key);
      return response;
    }

    const session = readSession(request, key, mobile);
    if (!session) return reply(409);
    if (!allow("verify:" + mobile, 8, 600000)) return reply(429);
    if (!session.approved) {
      const result = await twoFactor(key, "VERIFY", session.id, code);
      if (result.limited) return reply(429);
      if (result.Status !== "Success" || result.Details !== "OTP Matched") return reply(403);
    }

    try {
      let { error } = await supabaseAdmin.rpc("save_free_clarity_lead", {
        p_phone: mobile, p_name: name, p_email: email, p_role: profession,
      });
      if (error?.code === "PGRST202") {
        ({ error } = await supabaseAdmin.from("free_clarity_registrations").upsert({
          mobile, name, email, profession, verified_at: new Date().toISOString(),
        }, { onConflict: "mobile" }));
      }
      if (error) throw error;
    } catch {
      const response = NextResponse.json(
        { code: "registration_save_pending" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
      storeSession(response, { ...session, approved: true }, key);
      return response;
    }
    const response = reply(204);
    response.cookies.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
    return response;
  } catch {
    return reply(503);
  }
}
