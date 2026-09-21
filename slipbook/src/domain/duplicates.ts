export function isDuplicateExpense(input: {
  date: string;
  amountCents: number;
  vendor?: string | null;
  existing: { date: string; amountCents: number; vendor?: string | null; id?: string }[];
  ignoreId?: string;
}): boolean {
  const vendor = (input.vendor ?? '').trim().toLowerCase();
  return input.existing.some((row) => {
    if (input.ignoreId && row.id === input.ignoreId) return false;
    const otherVendor = (row.vendor ?? '').trim().toLowerCase();
    return row.date === input.date && row.amountCents === input.amountCents && otherVendor === vendor;
  });
}
