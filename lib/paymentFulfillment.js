import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { safelyRunEmail, sendPaymentSuccessEmail } from "@/lib/email";
import { safelyRunWhatsApp, sendPaymentSuccessWhatsApp } from "@/lib/whatsapp";
import { queueConversion } from "@/lib/platformConversions";

export async function reconcilePayment(payment) {
  const { error } = await supabaseAdmin.rpc("fulfill_payment", { p_payment: payment.id });
  if (error) throw error;
  if (payment.status !== "success") return;
  await Promise.all([
    safelyRunEmail(() => sendPaymentSuccessEmail(payment), "Payment confirmation"),
    safelyRunWhatsApp(() => sendPaymentSuccessWhatsApp(payment), "Payment confirmation"),
    queueConversion("Purchase", payment),
  ]);
}

// The caller supplies a payment fetched directly from Razorpay after signature verification.
export async function recordPayment(entity, signature) {
  const { data: order, error } = await supabaseAdmin.from("payments")
    .select("id,expected_amount,expected_currency,status,refunded_amount,fulfillment_pending,razorpay_payment_id")
    .eq("razorpay_order_id", entity.order_id).single();
  if (error || !order) throw new Error("Unknown payment order");
  if (entity.amount !== order.expected_amount || entity.currency !== order.expected_currency ||
      !["authorized", "captured", "refunded"].includes(entity.status)) {
    throw new Error("Unconfirmed payment");
  }
  if (order.status === "refunded") return "refunded";
  if (entity.status === "authorized") return "pending";
  const refunded = entity.status === "refunded" || entity.amount_refunded >= entity.amount;
  const refundAmount = refunded ? entity.amount : entity.amount_refunded || 0;
  if (order.status === "success") {
    if (order.razorpay_payment_id !== entity.id) throw new Error("Conflicting payment reference");
    if (!order.fulfillment_pending && order.refunded_amount >= refundAmount) return "success";
  }
  const { data: payment, error: saveError } = await supabaseAdmin.from("payments")
    .update({
      status: refunded ? "refunded" : "success",
      razorpay_payment_id: entity.id,
      ...(signature && { razorpay_signature: signature }),
      refunded_amount: refundAmount,
      fulfillment_pending: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id).neq("status", "refunded").lte("refunded_amount", refundAmount)
    .select().maybeSingle();
  if (saveError) throw saveError;
  if (!payment) return "pending";
  await reconcilePayment(payment);
  return payment.status;
}
