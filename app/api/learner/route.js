import { NextResponse } from "next/server";
import { verifiedIdentity } from "@/lib/customerAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

function reply(body, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function rows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function POST(request) {
  if (!rateLimit({ key: "learner:" + getClientIp(request), limit: 60, windowMs: 60000 }).allowed) {
    return reply({ message: "Please try again in a minute." }, 429);
  }
  try {
    const auth = await verifiedIdentity(request);
    if (!auth) return reply({ message: "Sign in to continue." }, 401);
    const { data: id, error } = await supabaseAdmin.rpc("resolve_customer", {
      p_auth: auth.id, p_email: auth.email, p_name: "", p_phone: null,
    });
    if (error || !id) return reply({ message: "We couldn’t link this account. Contact hello@dreamandscale.com for help." }, 409);
    const { resourceId, complete, profileOnly } = await request.json();
    const getProfile = () => rows(supabaseAdmin.from("users").select("name,email,phone").eq("id", id).single());
    if (profileOnly === true) return reply({ profile: await getProfile() });
    const enrollments = await rows(supabaseAdmin.from("enrollments")
      .select("offering_id,activated_at,expires_at,offerings(title)")
      .eq("user_id", id).eq("status", "active")
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString()));
    const programs = enrollments.map(item => item.offering_id);
    if (resourceId) {
      if (!programs.length) return reply({}, 403);
      const lesson = await rows(supabaseAdmin.from("learning_resources")
        .select("id,title,content").eq("id", resourceId).eq("published", true)
        .in("offering_id", programs).maybeSingle());
      if (!lesson) return reply({}, 403);
      if (complete === true) {
        await rows(supabaseAdmin.from("lesson_progress").upsert({ user_id: id, resource_id: lesson.id },
          { onConflict: "user_id,resource_id", ignoreDuplicates: true }));
      }
      return reply({ lesson });
    }
    const [profile, registrations, assessments, lessons, progress] = await Promise.all([
      getProfile(),
      rows(supabaseAdmin.from("registrations")
        .select("id,status,offering_id,offerings(title,amount,currency,available),offering_sessions(starts_at,status,meeting_url),attendance(status),payments(amount,currency,status,created_at,refunded_amount,checkout_closed_at)")
        .eq("user_id", id).order("created_at", { ascending: false })),
      rows(supabaseAdmin.from("assessments").select("id,report,completed_at").eq("user_id", id)
        .order("completed_at", { ascending: false })),
      programs.length ? rows(supabaseAdmin.from("learning_resources").select("id,offering_id,title")
        .in("offering_id", programs).eq("published", true).order("position")) : [],
      rows(supabaseAdmin.from("lesson_progress").select("resource_id").eq("user_id", id)),
    ]);
    for (const booking of registrations) {
      const session = booking.offering_sessions;
      if (session && (booking.status !== "confirmed" || session.status !== "scheduled" ||
          booking.attendance?.status === "cancelled")) delete session.meeting_url;
    }
    return reply({ profile, registrations, assessments, enrollments, lessons, completed: progress.map(p => p.resource_id) });
  } catch {
    return reply({ message: "Your dashboard couldn’t load. Please try again." }, 503);
  }
}
