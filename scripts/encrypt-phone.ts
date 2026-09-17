/**
 * One-off helper: PHONE_ENCRYPTION_KEY=... npx tsx scripts/encrypt-phone.ts +27821234567
 */
import { encryptPhone } from "../src/lib/crypto/phone";

const phone = process.argv[2];
if (!phone) {
  console.error("Usage: npx tsx scripts/encrypt-phone.ts <E.164 phone>");
  process.exit(1);
}

const enc = encryptPhone(phone);
console.log(
  JSON.stringify(
    {
      client_phone_ciphertext: enc.ciphertext,
      client_phone_iv: enc.iv,
      client_phone_tag: enc.tag,
      client_phone_last4: enc.last4,
    },
    null,
    2,
  ),
);
