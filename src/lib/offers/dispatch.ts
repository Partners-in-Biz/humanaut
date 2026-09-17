import { decryptPhone } from "@/lib/crypto/phone";
import { getEnv } from "@/lib/env";
import { cancelScheduledMessage, scheduleOfferExpiry } from "@/lib/qstash/client";
import { buildOfferSms, sendSms } from "@/lib/sms-portal/client";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { cancelYocoCheckout, createYocoCheckout } from "@/lib/yoco/client";
import type { Merchant, WaitlistLead, WeekdayCode } from "@/types/database";
import { WEEKDAY_CODES } from "@/types/database";

export type CancellationPayload = {
  merchantId: string;
  cancellationTime: string;
  slotStart: string;
  discountedPriceZar?: number;
  discountPercent?: number;
};

function weekdayCodeForSlot(slotStartIso: string, timeZone: string): WeekdayCode {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  });
  const short = formatter.format(new Date(slotStartIso)).toLowerCase().slice(0, 3);
  const match = WEEKDAY_CODES.find((d) => d === short);
  if (!match) {
    // Fallback: UTC day
    return WEEKDAY_CODES[new Date(slotStartIso).getUTCDay()];
  }
  return match;
}

function formatSlotLabel(slotStartIso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(slotStartIso));
}

async function getMerchant(merchantId: string): Promise<Merchant> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("merchants")
    .select(
      "id, business_name, yoco_secret_key, yoco_webhook_secret, sms_portal_key, default_deposit_zar, hold_time_minutes, timezone",
    )
    .eq("id", merchantId)
    .single();

  if (error || !data) {
    throw new Error(`Merchant not found: ${merchantId}`);
  }
  return data as Merchant;
}

async function alreadyContactedWaitlistIds(
  merchantId: string,
  slotStart: string,
): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("slot_offers")
    .select("waitlist_id")
    .eq("merchant_id", merchantId)
    .eq("slot_start", slotStart);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => row.waitlist_id as string);
}

export async function selectNextWaitlistLead(params: {
  merchantId: string;
  slotStart: string;
  timezone: string;
}): Promise<WaitlistLead | null> {
  const supabase = getSupabaseAdmin();
  const day = weekdayCodeForSlot(params.slotStart, params.timezone);
  const excludeIds = await alreadyContactedWaitlistIds(
    params.merchantId,
    params.slotStart,
  );

  const exclude = new Set(excludeIds);
  const { data, error } = await supabase
    .from("waitlists")
    .select(
      "id, merchant_id, client_name, client_phone_ciphertext, client_phone_iv, client_phone_tag, client_phone_last4, popia_opt_in, preferred_days, status, rank_score, created_at",
    )
    .eq("merchant_id", params.merchantId)
    .eq("status", "active")
    .eq("popia_opt_in", true)
    .contains("preferred_days", [day])
    .order("rank_score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) throw new Error(error.message);
  const lead = (data as WaitlistLead[] | null)?.find((row) => !exclude.has(row.id));
  return lead ?? null;
}

export type DispatchResult =
  | {
      ok: true;
      offerId: string;
      waitlistId: string;
      expiresAt: string;
      checkoutId: string;
      paymentUrl: string;
      qstashMessageId: string;
    }
  | { ok: false; reason: "no_eligible_lead" };

/**
 * Match POPIA-opted-in waitlist lead → create pending offer → Yoco link → SMS → QStash timer.
 */
export async function dispatchSlotOffer(
  payload: CancellationPayload,
): Promise<DispatchResult> {
  const merchant = await getMerchant(payload.merchantId);
  const lead = await selectNextWaitlistLead({
    merchantId: merchant.id,
    slotStart: payload.slotStart,
    timezone: merchant.timezone,
  });

  if (!lead) {
    return { ok: false, reason: "no_eligible_lead" };
  }

  const depositZar =
    payload.discountedPriceZar ?? Number(merchant.default_deposit_zar);
  const holdMinutes = merchant.hold_time_minutes;
  const expiresAt = new Date(Date.now() + holdMinutes * 60_000).toISOString();

  const supabase = getSupabaseAdmin();
  const { data: offer, error: insertError } = await supabase
    .from("slot_offers")
    .insert({
      merchant_id: merchant.id,
      waitlist_id: lead.id,
      cancellation_time: payload.cancellationTime,
      slot_start: payload.slotStart,
      discounted_price_zar: depositZar,
      expires_at: expiresAt,
      status: "pending",
    })
    .select(
      "id, merchant_id, waitlist_id, cancellation_time, slot_start, discounted_price_zar, expires_at, yoco_checkout_id, yoco_redirect_url, qstash_message_id, status",
    )
    .single();

  if (insertError || !offer) {
    throw new Error(insertError?.message ?? "Failed to create slot_offer");
  }

  const baseUrl = (getEnv().APP_BASE_URL ?? "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  const amountCents = Math.round(Number(depositZar) * 100);

  const checkout = await createYocoCheckout({
    secretKey: merchant.yoco_secret_key,
    amountCents,
    successUrl: `${baseUrl}/payment/success?offer=${offer.id}`,
    cancelUrl: `${baseUrl}/payment/cancel?offer=${offer.id}`,
    idempotencyKey: offer.id,
    metadata: {
      slot_offer_id: offer.id,
      merchant_id: merchant.id,
      waitlist_id: lead.id,
    },
  });

  const phone = decryptPhone({
    ciphertext: lead.client_phone_ciphertext,
    iv: lead.client_phone_iv,
    tag: lead.client_phone_tag,
  });

  const discountLabel =
    payload.discountPercent != null
      ? `${payload.discountPercent}% off`
      : `R${Number(depositZar).toFixed(0)} deposit`;

  const smsBody = buildOfferSms({
    clientName: lead.client_name.split(" ")[0] ?? lead.client_name,
    salonName: merchant.business_name,
    slotLabel: formatSlotLabel(payload.slotStart, merchant.timezone),
    discountLabel,
    holdMinutes,
    paymentUrl: checkout.redirectUrl,
  });

  await sendSms({
    smsPortalKey: merchant.sms_portal_key,
    destination: phone,
    content: smsBody,
  });

  const { messageId } = await scheduleOfferExpiry({
    offerId: offer.id,
    delaySeconds: holdMinutes * 60,
  });

  const { error: updateError } = await supabase
    .from("slot_offers")
    .update({
      yoco_checkout_id: checkout.id,
      yoco_redirect_url: checkout.redirectUrl,
      qstash_message_id: messageId,
    })
    .eq("id", offer.id);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return {
    ok: true,
    offerId: offer.id,
    waitlistId: lead.id,
    expiresAt,
    checkoutId: checkout.id,
    paymentUrl: checkout.redirectUrl,
    qstashMessageId: messageId,
  };
}

export async function markOfferPaid(params: {
  offerId?: string | null;
  checkoutId?: string | null;
}): Promise<{ updated: boolean; offerId?: string }> {
  const supabase = getSupabaseAdmin();

  let offerQuery = supabase
    .from("slot_offers")
    .select("id, status, qstash_message_id, waitlist_id")
    .eq("status", "pending");

  if (params.offerId) {
    offerQuery = offerQuery.eq("id", params.offerId);
  } else if (params.checkoutId) {
    offerQuery = offerQuery.eq("yoco_checkout_id", params.checkoutId);
  } else {
    return { updated: false };
  }

  const { data: offer, error } = await offerQuery.maybeSingle();
  if (error) throw new Error(error.message);
  if (!offer) return { updated: false };

  const { data: updated, error: updateError } = await supabase
    .from("slot_offers")
    .update({ status: "paid" })
    .eq("id", offer.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (updateError) throw new Error(updateError.message);
  if (!updated) return { updated: false };

  await cancelScheduledMessage(offer.qstash_message_id);

  await supabase
    .from("waitlists")
    .update({ status: "fulfilled" })
    .eq("id", offer.waitlist_id);

  // Calendar lock + WhatsApp confirmation intentionally deferred (API MVP).
  return { updated: true, offerId: offer.id };
}

export async function expireOfferAndRollForward(offerId: string): Promise<{
  expired: boolean;
  next?: DispatchResult;
}> {
  const supabase = getSupabaseAdmin();
  const { data: offer, error } = await supabase
    .from("slot_offers")
    .select(
      "id, merchant_id, waitlist_id, cancellation_time, slot_start, discounted_price_zar, yoco_checkout_id, status",
    )
    .eq("id", offerId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!offer) return { expired: false };
  if (offer.status !== "pending") {
    return { expired: false };
  }

  const { data: expiredRow, error: expireError } = await supabase
    .from("slot_offers")
    .update({ status: "expired" })
    .eq("id", offerId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (expireError) throw new Error(expireError.message);
  if (!expiredRow) return { expired: false };

  const merchant = await getMerchant(offer.merchant_id);
  if (offer.yoco_checkout_id) {
    await cancelYocoCheckout(merchant.yoco_secret_key, offer.yoco_checkout_id);
  }

  const next = await dispatchSlotOffer({
    merchantId: offer.merchant_id,
    cancellationTime: offer.cancellation_time,
    slotStart: offer.slot_start,
    discountedPriceZar: Number(offer.discounted_price_zar),
  });

  return { expired: true, next };
}
