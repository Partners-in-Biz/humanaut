import { PLAN_CAPS, type Plan } from './caps';

export type CreditKind = 'included_grant' | 'purchase' | 'spend' | 'expiry';

export type CreditLot = {
  id: string;
  kind: CreditKind;
  delta: number;
  remaining: number;
  expiresAt: string | null;
  createdAt: string;
};

export type CreditState = {
  plan: Plan;
  monthKey: string;
  includedUsedThisMonth: number;
  purchasedLots: CreditLot[];
};

export const PURCHASE_PACK = {
  amountZarCents: 5000,
  credits: 100,
  expiresAfterDays: 365,
} as const;

export function monthKeyFromIso(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function includedRemaining(state: CreditState, todayMonthKey: string): number {
  const used =
    state.monthKey === todayMonthKey ? state.includedUsedThisMonth : 0;
  return Math.max(0, PLAN_CAPS[state.plan].includedAiReads - used);
}

export function purchasedRemaining(lots: CreditLot[], todayIso: string): number {
  return lots
    .filter((lot) => lot.kind === 'purchase' && lot.remaining > 0)
    .filter((lot) => !lot.expiresAt || lot.expiresAt >= todayIso)
    .reduce((sum, lot) => sum + lot.remaining, 0);
}

export function totalAiReadsRemaining(state: CreditState, todayIso: string): number {
  const month = monthKeyFromIso(todayIso);
  return includedRemaining(state, month) + purchasedRemaining(state.purchasedLots, todayIso);
}

export function canCallVision(state: CreditState, todayIso: string): boolean {
  return totalAiReadsRemaining(state, todayIso) > 0;
}

export type SpendPlan =
  | { ok: true; from: 'included' | 'purchased'; lotId?: string }
  | { ok: false };

export function planAiSpend(state: CreditState, todayIso: string): SpendPlan {
  const month = monthKeyFromIso(todayIso);
  if (includedRemaining(state, month) > 0) {
    return { ok: true, from: 'included' };
  }
  const usable = state.purchasedLots
    .filter((lot) => lot.kind === 'purchase' && lot.remaining > 0)
    .filter((lot) => !lot.expiresAt || lot.expiresAt >= todayIso)
    .sort((a, b) => {
      const exp = (a.expiresAt ?? '9999-12-31').localeCompare(b.expiresAt ?? '9999-12-31');
      if (exp !== 0) return exp;
      return a.createdAt.localeCompare(b.createdAt);
    });
  const lot = usable[0];
  if (!lot) return { ok: false };
  return { ok: true, from: 'purchased', lotId: lot.id };
}

export function addMonthsIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function purchasePackExpiresOn(purchasedOnIso: string): string {
  return addMonthsIso(purchasedOnIso, PURCHASE_PACK.expiresAfterDays);
}
