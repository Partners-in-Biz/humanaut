/** All money is stored in integer cents. Currency code is always ZAR in v1 UI. */

export function parseAmountToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const compact = trimmed.replace(/\s/g, '').replace(/^R/i, '');
  if (!compact || /[^0-9.,]/.test(compact)) return null;

  const lastComma = compact.lastIndexOf(',');
  const lastPoint = compact.lastIndexOf('.');
  let normalized: string;

  if (lastComma >= 0 && lastPoint >= 0) {
    const decimalSep = lastComma > lastPoint ? ',' : '.';
    const thousandSep = decimalSep === ',' ? '.' : ',';
    normalized = compact.split(thousandSep).join('');
    if (decimalSep === ',') normalized = normalized.replace(',', '.');
  } else if (lastComma >= 0) {
    const fraction = compact.slice(lastComma + 1);
    if (fraction.length <= 2) {
      normalized = compact.replace(',', '.');
    } else {
      normalized = compact.replace(/,/g, '');
    }
  } else if (lastPoint >= 0) {
    const fraction = compact.slice(lastPoint + 1);
    if (fraction.length <= 2) {
      normalized = compact;
    } else {
      normalized = compact.replace(/\./g, '');
    }
  } else {
    normalized = compact;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

export function formatZarFromCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, '0');
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}R${grouped}.${fraction}`;
}

export function formatZarPlain(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}
