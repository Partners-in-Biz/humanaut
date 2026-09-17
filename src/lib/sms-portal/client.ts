import { isMockExternals } from "@/lib/env";

const SMS_PORTAL_BASE = "https://rest.smsportal.com/v3";

export type SendSmsInput = {
  /** Format: `clientId:apiSecret` (SMS Portal Basic auth pair). */
  smsPortalKey: string;
  destination: string;
  content: string;
  testMode?: boolean;
};

export type SendSmsResult = {
  eventId?: string;
  cost?: number;
  messages?: unknown;
  mock?: boolean;
};

function basicAuthHeader(smsPortalKey: string): string {
  const encoded = Buffer.from(smsPortalKey, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

export async function sendSms(input: SendSmsInput): Promise<SendSmsResult> {
  if (isMockExternals()) {
    return {
      eventId: `mock_sms_${crypto.randomUUID()}`,
      mock: true,
      messages: [
        {
          destination: input.destination,
          content: input.content,
        },
      ],
    };
  }

  const res = await fetch(`${SMS_PORTAL_BASE}/BulkMessages`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(input.smsPortalKey),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messages: [
        {
          destination: input.destination.replace(/\D/g, ""),
          content: input.content,
        },
      ],
      sendOptions: {
        testMode: input.testMode ?? false,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`SMS Portal send failed (${res.status}): ${body}`);
  }

  return (await res.json()) as SendSmsResult;
}

export function buildOfferSms(params: {
  clientName: string;
  salonName: string;
  slotLabel: string;
  discountLabel: string;
  holdMinutes: number;
  paymentUrl: string;
}): string {
  return (
    `Hi ${params.clientName}, an early slot opened at ${params.salonName} ` +
    `for ${params.slotLabel} (${params.discountLabel}). ` +
    `Pay deposit to lock it in ${params.holdMinutes} mins: ${params.paymentUrl}`
  );
}
