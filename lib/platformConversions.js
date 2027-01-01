import { deliverMetaEvent, hasMeasurementSnapshot, metaCapiConfigured } from "@/lib/metaConversions";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function queueConversion(eventName, record) {
  if (!metaCapiConfigured() || process.env.PLATFORM_META_EVENTS !== "true") return;
  const purchase = eventName === "Purchase";
  if (purchase && (!hasMeasurementSnapshot(record.attribution) || record.meta_deployment_environment !== "production")) return;
  const eventId = purchase ? "purchase_" + record.razorpay_order_id : "free_clarity_registration_" + record.id;
  const path = purchase ? "/payment-success" : "/free-startup-and-business-clarity-session";
  try {
    const { error } = await supabaseAdmin.from("meta_conversion_events").upsert({
      event_id: eventId,
      event_name: eventName,
      meta_deployment_environment: "production",
      razorpay_order_id: purchase ? record.razorpay_order_id : null,
      platform_event: true,
      payload: {
        event_time: Math.floor(Date.now() / 1000),
        action_source: "website",
        event_source_url: "https://www.dreamandscale.com" + path,
        custom_data: purchase ? {
          currency: record.currency, value: record.amount / 100, order_id: record.razorpay_order_id,
          content_ids: [record.program_id],
        } : { content_name: "Free Clarity Session" },
      },
    }, { onConflict: "event_id", ignoreDuplicates: true });
    if (error) throw error;
    await deliverMetaEvent(eventId);
  } catch {
    console.warn("Conversion delivery deferred", eventId);
  }
}
