import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  PHONE_ENCRYPTION_KEY: z.string().min(32).optional(),
  CANCELLATION_WEBHOOK_SECRET: z.string().min(8).optional(),
  QSTASH_TOKEN: z.string().min(1).optional(),
  QSTASH_CURRENT_SIGNING_KEY: z.string().min(1).optional(),
  QSTASH_NEXT_SIGNING_KEY: z.string().min(1).optional(),
  APP_BASE_URL: z.string().url().optional(),
  REVIVEBOT_MOCK_EXTERNALS: z
    .enum(["true", "false"])
    .optional()
    .default("false"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  cached = envSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    PHONE_ENCRYPTION_KEY: process.env.PHONE_ENCRYPTION_KEY,
    CANCELLATION_WEBHOOK_SECRET: process.env.CANCELLATION_WEBHOOK_SECRET,
    QSTASH_TOKEN: process.env.QSTASH_TOKEN,
    QSTASH_CURRENT_SIGNING_KEY: process.env.QSTASH_CURRENT_SIGNING_KEY,
    QSTASH_NEXT_SIGNING_KEY: process.env.QSTASH_NEXT_SIGNING_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
    REVIVEBOT_MOCK_EXTERNALS: process.env.REVIVEBOT_MOCK_EXTERNALS ?? "false",
  });
  return cached;
}

export function requireEnv<K extends keyof AppEnv>(key: K): NonNullable<AppEnv[K]> {
  const value = getEnv()[key];
  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing required environment variable: ${String(key)}`);
  }
  return value as NonNullable<AppEnv[K]>;
}

export function isMockExternals(): boolean {
  return getEnv().REVIVEBOT_MOCK_EXTERNALS === "true";
}
