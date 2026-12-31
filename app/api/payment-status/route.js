import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("order_id");

    if (!rateLimit({ key: "payment-status:" + getClientIp(request), limit: 90, windowMs: 60000 }).allowed) {
      return NextResponse.json({ success: false, paid: false }, { status: 429 });
    }
    if (!orderId || orderId.length > 100) {
      return NextResponse.json(
        { success: false, paid: false, message: "Missing order id." },
        { status: 400 }
      );
    }

    const { data: payment, error } = await supabaseAdmin
      .from("payments")
      .select("razorpay_order_id, status, program_id, expected_amount, expected_currency, fulfillment_pending, registrations(offering_sessions(starts_at))")
      .eq("razorpay_order_id", orderId)
      .single();

    if (error || !payment) {
      return NextResponse.json(
        { success: false, paid: false, message: "Payment order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      paid: payment.status === "success" && !payment.fulfillment_pending,
      sessionStartsAt: payment.registrations?.offering_sessions?.starts_at,
      payment: {
        razorpay_order_id: payment.razorpay_order_id,
        status: payment.status,
        program_id: payment.program_id,
        expected_amount: payment.expected_amount,
        expected_currency: payment.expected_currency,
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Payment status API error:", error);
    return NextResponse.json(
      { success: false, paid: false, message: "Could not verify payment status." },
      { status: 500 }
    );
  }
}
