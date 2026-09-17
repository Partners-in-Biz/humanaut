import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function GET() {
  const env = getEnv();
  return NextResponse.json({
    ok: true,
    service: "revivebot",
    mock_externals: env.REVIVEBOT_MOCK_EXTERNALS === "true",
    configured: {
      supabase: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
      phone_encryption: Boolean(env.PHONE_ENCRYPTION_KEY),
      cancellation_webhook: Boolean(env.CANCELLATION_WEBHOOK_SECRET),
      qstash: Boolean(env.QSTASH_TOKEN),
      app_base_url: Boolean(env.APP_BASE_URL),
    },
  });
}
