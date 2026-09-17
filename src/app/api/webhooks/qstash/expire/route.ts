import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyQStashRequest } from "@/lib/qstash/client";
import { expireOfferAndRollForward } from "@/lib/offers/dispatch";
import { isMockExternals } from "@/lib/env";

export const runtime = "nodejs";

const bodySchema = z.object({
  offerId: z.string().uuid(),
});

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("upstash-signature") ??
    request.headers.get("Upstash-Signature");

  const valid =
    (isMockExternals() && !signature) ||
    (await verifyQStashRequest(rawBody, signature));

  if (!valid) {
    return NextResponse.json({ error: "Invalid QStash signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await expireOfferAndRollForward(parsed.data.offerId);
    return NextResponse.json({
      ok: true,
      expired: result.expired,
      next: result.next ?? null,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "qstash_expire_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return NextResponse.json({ error: "Expire failed" }, { status: 500 });
  }
}
