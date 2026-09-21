export type Plan = 'free' | 'paid';

export const PLAN_CAPS = {
  free: {
    businesses: 1,
    vehicles: 1,
    recurring: 3,
    assets: 5,
    photosPerExpense: 1,
    includedAiReads: 20,
  },
  paid: {
    businesses: 3,
    vehicles: 3,
    recurring: 20,
    assets: 30,
    photosPerExpense: 2,
    includedAiReads: 200,
  },
} as const;

export type CapKind = 'businesses' | 'vehicles' | 'recurring' | 'assets';

export function wouldExceedCap(
  plan: Plan,
  kind: CapKind,
  currentActiveCount: number,
): boolean {
  return currentActiveCount >= PLAN_CAPS[plan][kind];
}

export function secondPhotoAllowed(plan: Plan): boolean {
  return PLAN_CAPS[plan].photosPerExpense >= 2;
}

export function exportAnyPeriodAllowed(plan: Plan): boolean {
  return plan === 'paid';
}

export function cloudAllowed(plan: Plan): boolean {
  return plan === 'paid';
}

export function accountantLinkAllowed(plan: Plan): boolean {
  return plan === 'paid';
}

export function homeOfficeAnnexureAllowed(plan: Plan): boolean {
  return plan === 'paid';
}
