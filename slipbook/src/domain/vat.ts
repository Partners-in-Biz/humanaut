export type VatStatus = 'none' | 'voluntary' | 'compulsory';

export function isVatRegistered(status: VatStatus): boolean {
  return status !== 'none';
}

export function vatNumberRequired(status: VatStatus): boolean {
  return status !== 'none';
}

export function expenseVatFieldsRequired(status: VatStatus): boolean {
  return status !== 'none';
}

export function validateBusinessVat(input: {
  vatStatus: VatStatus;
  vatNumber?: string | null;
}): string | null {
  if (vatNumberRequired(input.vatStatus) && !input.vatNumber?.trim()) {
    return 'VAT number is required when the business is registered.';
  }
  return null;
}

export function validateExpenseVat(input: {
  vatStatus: VatStatus;
  amountCents: number;
  vatCents: number | null | undefined;
}): string | null {
  if (!expenseVatFieldsRequired(input.vatStatus)) return null;
  if (input.vatCents === null || input.vatCents === undefined) {
    return 'VAT amount is required.';
  }
  if (input.vatCents < 0) return 'VAT amount cannot be negative.';
  if (input.vatCents > input.amountCents) {
    return 'VAT amount cannot exceed the slip amount.';
  }
  return null;
}
