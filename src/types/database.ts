export type WaitlistStatus = "active" | "fulfilled" | "opt_out";
export type SlotOfferStatus = "pending" | "accepted" | "expired" | "paid";

export type Merchant = {
  id: string;
  business_name: string;
  yoco_secret_key: string;
  yoco_webhook_secret: string | null;
  sms_portal_key: string;
  default_deposit_zar: number;
  hold_time_minutes: number;
  timezone: string;
};

export type WaitlistLead = {
  id: string;
  merchant_id: string;
  client_name: string;
  client_phone_ciphertext: string;
  client_phone_iv: string;
  client_phone_tag: string;
  client_phone_last4: string | null;
  popia_opt_in: boolean;
  preferred_days: string[];
  status: WaitlistStatus;
  rank_score: number;
  created_at: string;
};

export type SlotOffer = {
  id: string;
  merchant_id: string;
  waitlist_id: string;
  cancellation_time: string;
  slot_start: string;
  discounted_price_zar: number;
  expires_at: string;
  yoco_checkout_id: string | null;
  yoco_redirect_url: string | null;
  qstash_message_id: string | null;
  status: SlotOfferStatus;
};

export const WEEKDAY_CODES = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
] as const;

export type WeekdayCode = (typeof WEEKDAY_CODES)[number];
