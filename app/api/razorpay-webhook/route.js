import { NextResponse } from "next/server";
import crypto from "crypto";
import Razorpay from "razorpay";
import { recordPayment } from "@/lib/paymentFulfillment";
import { safeCompareHex } from "@/lib/security";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export async function POST(request) {
  try {
    const rawBody = await request.text();

    const razorpaySignature = request.headers.get("x-razorpay-signature");

    if (!razorpaySignature) {
      return NextResponse.json(
        { success: false, message: "Missing Razorpay signature." },
        { status: 400 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");

    if (!safeCompareHex(expectedSignature, razorpaySignature)) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    const event = JSON.parse(rawBody);

    const eventType = event.event;

    const paymentEntity = event.payload?.payment?.entity;
    const orderEntity = event.payload?.order?.entity;

    const razorpayPaymentId = paymentEntity?.id;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || null;

    if (eventType === "refund.processed") {
      const paymentId = event.payload?.refund?.entity?.payment_id;
      await recordPayment(await razorpay.payments.fetch(paymentId));
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const entity = razorpayPaymentId
        ? await razorpay.payments.fetch(razorpayPaymentId)
        : (await razorpay.orders.fetchPayments(razorpayOrderId)).items.find(item => item.status === "captured");
      if (!entity || entity.order_id !== razorpayOrderId) throw new Error("Missing captured payment");
      await recordPayment(entity);
    }

    if (eventType === "payment.failed") {
      const { data: failedPayment, error: failureError } = await supabaseAdmin
        .from("payments")
        .update({
          status: "failed",
          razorpay_payment_id: razorpayPaymentId,
          error_code: paymentEntity?.error_code || null,
          error_description: paymentEntity?.error_description || null,
          updated_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", razorpayOrderId)
        .in("status", ["created", "failed"])
        .select()
        .maybeSingle();

      if (failureError) throw failureError;
      if (failedPayment?.lead_id) {
        const { error } = await supabaseAdmin
          .from("leads")
          .update({ payment_status: "failed" })
          .eq("id", failedPayment.lead_id)
          .in("payment_status", ["pending", "failed"]);
        if (error) throw error;
      }

    }

    return NextResponse.json({
      success: true,
      message: "Webhook processed.",
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);

    return NextResponse.json(
      { success: false, message: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
