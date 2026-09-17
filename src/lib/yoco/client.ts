import { isMockExternals } from "@/lib/env";

const YOCO_BASE = "https://payments.yoco.com/api";

export type CreateCheckoutInput = {
  secretKey: string;
  amountCents: number;
  currency?: "ZAR";
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
  idempotencyKey?: string;
};

export type YocoCheckout = {
  id: string;
  redirectUrl: string;
  status?: string;
  amount?: number;
  currency?: string;
  metadata?: Record<string, string>;
};

export async function createYocoCheckout(
  input: CreateCheckoutInput,
): Promise<YocoCheckout> {
  if (isMockExternals()) {
    const id = `chk_mock_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      id,
      redirectUrl: `https://payments.yoco.com/checkout/${id}`,
      status: "created",
      amount: input.amountCents,
      currency: input.currency ?? "ZAR",
      metadata: input.metadata,
    };
  }

  const res = await fetch(`${YOCO_BASE}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.secretKey}`,
      "Content-Type": "application/json",
      ...(input.idempotencyKey
        ? { "Idempotency-Key": input.idempotencyKey }
        : {}),
    },
    body: JSON.stringify({
      amount: input.amountCents,
      currency: input.currency ?? "ZAR",
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      metadata: input.metadata,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Yoco checkout failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as YocoCheckout;
  if (!data.id || !data.redirectUrl) {
    throw new Error("Yoco checkout response missing id/redirectUrl");
  }
  return data;
}

/** Best-effort cancel; Checkout API may not support revoke — expiry is enforced in-app. */
export async function cancelYocoCheckout(
  secretKey: string,
  checkoutId: string,
): Promise<void> {
  if (isMockExternals()) return;
  // No documented cancel endpoint for hosted checkouts; log for ops visibility.
  console.info(
    JSON.stringify({
      level: "info",
      msg: "yoco_checkout_marked_expired_locally",
      checkoutId,
      secretKeyPresent: Boolean(secretKey),
    }),
  );
}
