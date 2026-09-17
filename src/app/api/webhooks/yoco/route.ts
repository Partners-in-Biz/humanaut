import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { markOfferPaid } from "@/lib/offers/dispatch";
import { extractCheckoutId, verifyYocoWebhook } from "@/lib/yoco/webhook";
import { isMockExternals } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();

  let event;
  try {
    if (isMockExternals() && !request.headers.get("webhook-signature")) {
      event = JSON.parse(rawBody) as {
        id: string;
        type: string;
        payload?: {
          checkoutId?: string;
          metadata?: Record<string, string>;
        };
      };
    } else {
      // Resolve merchant webhook secret via checkout metadata when possible.
      // For multi-tenant: parse once for metadata, then verify with merchant secret.
      const provisional = JSON.parse(rawBody) as {
        payload?: { metadata?: Record<string, string>; checkoutId?: string };
      };
      const merchantId = provisional.payload?.metadata?.merchant_id;
      let webhookSecret = process.env.YOCO_WEBHOOK_SECRET ?? "";

      if (merchantId) {
        const { data: merchant } = await getSupabaseAdmin()
          .from("merchants")
          .select("yoco_webhook_secret")
          .eq("id", merchantId)
          .maybeSingle();
        if (merchant?.yoco_webhook_secret) {
          webhookSecret = merchant.yoco_webhook_secret;
        }
      }

      if (!webhookSecret) {
        return NextResponse.json(
          { error: "Webhook secret not configured" },
          { status: 500 },
        );
      }

      event = verifyYocoWebhook(rawBody, request.headers, webhookSecret);
    }
  } catch (err) {
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "yoco_webhook_verify_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (event.type !== "payment.succeeded") {
    return NextResponse.json({ ok: true, ignored: event.type });
  }

  const offerId = event.payload?.metadata?.slot_offer_id ?? null;
  const checkoutId = extractCheckoutId(event);

  try {
    const result = await markOfferPaid({ offerId, checkoutId });
    return NextResponse.json({
      ok: true,
      updated: result.updated,
      offer_id: result.offerId ?? null,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "yoco_webhook_process_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
