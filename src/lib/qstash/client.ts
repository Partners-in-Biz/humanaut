import { Client, Receiver } from "@upstash/qstash";
import { isMockExternals, requireEnv, getEnv } from "@/lib/env";

let client: Client | null = null;
let receiver: Receiver | null = null;

export function getQStashClient(): Client {
  if (!client) {
    client = new Client({ token: requireEnv("QSTASH_TOKEN") });
  }
  return client;
}

export function getQStashReceiver(): Receiver {
  if (!receiver) {
    receiver = new Receiver({
      currentSigningKey: requireEnv("QSTASH_CURRENT_SIGNING_KEY"),
      nextSigningKey: requireEnv("QSTASH_NEXT_SIGNING_KEY"),
    });
  }
  return receiver;
}

export async function scheduleOfferExpiry(params: {
  offerId: string;
  delaySeconds: number;
}): Promise<{ messageId: string }> {
  if (isMockExternals()) {
    return { messageId: `msg_mock_${params.offerId.slice(0, 8)}` };
  }

  const baseUrl = requireEnv("APP_BASE_URL").replace(/\/$/, "");
  const result = await getQStashClient().publishJSON({
    url: `${baseUrl}/api/webhooks/qstash/expire`,
    body: { offerId: params.offerId },
    delay: params.delaySeconds,
  });

  return { messageId: result.messageId };
}

export async function cancelScheduledMessage(
  messageId: string | null | undefined,
): Promise<void> {
  if (!messageId || isMockExternals()) return;
  try {
    await getQStashClient().messages.delete(messageId);
  } catch (err) {
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "qstash_cancel_failed",
        messageId,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
  }
}

export async function verifyQStashRequest(
  rawBody: string,
  signature: string | null,
): Promise<boolean> {
  if (isMockExternals() && getEnv().QSTASH_CURRENT_SIGNING_KEY === undefined) {
    return true;
  }
  if (!signature) return false;
  return getQStashReceiver().verify({
    signature,
    body: rawBody,
  });
}
