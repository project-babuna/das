import { NextResponse } from "next/server";
import crypto from "crypto";
import Razorpay from "razorpay";
import { recordPayment } from "@/lib/paymentFulfillment";
import { safeCompareHex } from "@/lib/security";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export async function POST(request) {
  try {
    const body = await request.json();

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { success: false, message: "Missing payment verification fields." },
        { status: 400 }
      );
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const isValid = safeCompareHex(generatedSignature, razorpay_signature);

    if (!isValid) {
      return NextResponse.json(
        { success: false, message: "Invalid payment signature." },
        { status: 400 }
      );
    }

    const entity = await razorpay.payments.fetch(razorpay_payment_id);
    if (entity.order_id !== razorpay_order_id || entity.id !== razorpay_payment_id) {
      return NextResponse.json({ success: false, message: "Payment order mismatch." }, { status: 400 });
    }
    const status = await recordPayment(entity, razorpay_signature);
    return NextResponse.json({
      success: status !== "refunded",
      pending: status === "pending",
      order_id: razorpay_order_id,
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    return NextResponse.json(
      { success: false, message: "Payment verification failed." },
      { status: 500 }
    );
  }
}
