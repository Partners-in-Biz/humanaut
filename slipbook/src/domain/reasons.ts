const REJECT_EXACT = new Set(['meeting', 'client', 'business', 'work']);

export function tripReasonError(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) return 'Reason is required.';
  if (REJECT_EXACT.has(trimmed.toLowerCase())) {
    return 'Say who or what the trip was for — not only “meeting” or “client”.';
  }
  return null;
}
