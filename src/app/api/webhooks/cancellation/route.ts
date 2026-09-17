import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { dispatchSlotOffer } from "@/lib/offers/dispatch";

export const runtime = "nodejs";

const cancellationSchema = z.object({
  merchant_id: z.string().uuid(),
  cancellation_time: z.string().datetime({ offset: true }),
  slot_start: z.string().datetime({ offset: true }),
  discounted_price_zar: z.number().positive().optional(),
  discount_percent: z.number().min(0).max(100).optional(),
});

function authorize(request: Request): boolean {
  const secret = getEnv().CANCELLATION_WEBHOOK_SECRET;
  if (!secret) {
    // Allow only when mock mode is on and no secret configured (local scaffold).
    return getEnv().REVIVEBOT_MOCK_EXTERNALS === "true";
  }
  const header =
    request.headers.get("authorization") ??
    request.headers.get("x-webhook-secret") ??
    "";
  const token = header.startsWith("Bearer ")
    ? header.slice("Bearer ".length)
    : header;
  return token === secret;
}

export async function POST(request: Request) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = cancellationSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await dispatchSlotOffer({
      merchantId: parsed.data.merchant_id,
      cancellationTime: parsed.data.cancellation_time,
      slotStart: parsed.data.slot_start,
      discountedPriceZar: parsed.data.discounted_price_zar,
      discountPercent: parsed.data.discount_percent,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, reason: result.reason },
        { status: 200 },
      );
    }

    return NextResponse.json({
      ok: true,
      offer_id: result.offerId,
      waitlist_id: result.waitlistId,
      expires_at: result.expiresAt,
      checkout_id: result.checkoutId,
      payment_url: result.paymentUrl,
      qstash_message_id: result.qstashMessageId,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "cancellation_webhook_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return NextResponse.json(
      { error: "Failed to process cancellation" },
      { status: 500 },
    );
  }
}
