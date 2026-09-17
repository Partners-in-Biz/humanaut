-- Example seed (replace secrets before running)
-- Encrypt phones via the app helper; placeholders below are invalid for real decrypt.

insert into public.merchants (
  id,
  business_name,
  yoco_secret_key,
  yoco_webhook_secret,
  sms_portal_key,
  default_deposit_zar,
  hold_time_minutes
) values (
  '11111111-1111-1111-1111-111111111111',
  'Demo Salon Cape Town',
  'sk_test_replace_me',
  'whsec_replace_me',
  'smsClientId:smsApiSecret',
  150.00,
  15
) on conflict (id) do nothing;
