import { Webhook } from "standardwebhooks";

export type YocoWebhookEvent = {
  id: string;
  type: string;
  createdDate?: string;
  payload?: {
    id?: string;
    amount?: number;
    currency?: string;
    metadata?: Record<string, string>;
    checkoutId?: string;
    status?: string;
    [key: string]: unknown;
  };
};

/**
 * Verify Yoco Checkout webhooks (Standard Webhooks: webhook-id,
 * webhook-timestamp, webhook-signature + whsec_ secret).
 */
export function verifyYocoWebhook(
  rawBody: string,
  headers: Headers,
  webhookSecret: string,
): YocoWebhookEvent {
  const wh = new Webhook(webhookSecret);
  const headerMap: Record<string, string> = {
    "webhook-id": headers.get("webhook-id") ?? "",
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  };
  const verified = wh.verify(rawBody, headerMap) as YocoWebhookEvent;
  return verified;
}

export function extractCheckoutId(event: YocoWebhookEvent): string | null {
  const meta = event.payload?.metadata;
  if (meta?.slot_offer_id) {
    // Prefer our metadata correlation when present
  }
  return (
    event.payload?.checkoutId ??
    (typeof event.payload?.metadata?.checkoutId === "string"
      ? event.payload.metadata.checkoutId
      : null) ??
    null
  );
}
