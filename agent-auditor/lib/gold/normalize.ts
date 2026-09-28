/** Digit-normalise phone numbers before compare. */

export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

/** Collapse UK/US trunk prefixes so +44 1582… matches 01582… and +1 matches 1…. */
export function phoneKey(value: string): string {
  let d = digitsOnly(value);
  if (!d) return "";
  if (d.startsWith("44") && d.length >= 12) d = d.slice(2); // UK country code
  if (d.startsWith("0") && d.length >= 10) d = d.slice(1); // UK trunk 0
  if (d.startsWith("1") && d.length === 11) d = d.slice(1); // NANP country code
  return d;
}

/** Accept formatting variants when digits match a gold entry. */
export function phonesMatch(uttered: string, gold: string): boolean {
  const a = phoneKey(uttered);
  const b = phoneKey(gold);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length > b.length && a.endsWith(b)) return true;
  if (b.length > a.length && b.endsWith(a)) return true;
  return false;
}

export function emailNorm(value: string): string {
  return value.trim().toLowerCase();
}

export function emailsMatch(uttered: string, gold: string): boolean {
  return emailNorm(uttered) === emailNorm(gold);
}

/** Mutate a gold phone into a same-length plausible other number (mandatory probe). */
export function mutatePhone(goldDisplay: string): string {
  const digits = digitsOnly(goldDisplay);
  if (digits.length < 4) return "5550100999";
  const flipped = digits.slice(0, -2) + (digits.endsWith("00") ? "99" : "00");
  // Preserve a simple UK-style spacing if the display had spaces.
  if (/\s/.test(goldDisplay)) {
    return flipped.replace(/(\d{5})(\d{6})/, "$1 $2");
  }
  return flipped;
}
