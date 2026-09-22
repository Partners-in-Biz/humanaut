import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PLAN_CAPS, wouldExceedCap, secondPhotoAllowed } from '../domain/caps.ts';
import { COPY } from '../domain/copy.ts';
import {
  canCallVision,
  includedRemaining,
  planAiSpend,
  purchasePackExpiresOn,
  PURCHASE_PACK,
  type CreditState,
} from '../domain/credits.ts';
import { isDuplicateExpense } from '../domain/duplicates.ts';
import { extractReceipt, isPoorPhoto, setVisionPort } from '../domain/extractReceipt.ts';
import { homeOfficePercent } from '../domain/homeOffice.ts';
import { formatZarFromCents, parseAmountToCents } from '../domain/money.ts';
import { freeExportWindow, fyRange, isIsoDate, periodFullyInside, resolveDashboardRange } from '../domain/periods.ts';
import { tripReasonError } from '../domain/reasons.ts';
import { expenseVatFieldsRequired } from '../domain/vat.ts';
import { isCategory, suggestCategories } from '../domain/categories.ts';
import { vehicleListLabel } from '../domain/vehicles.ts';

describe('money', () => {
  it('accepts point and comma decimals', () => {
    assert.equal(parseAmountToCents('450.00'), 45000);
    assert.equal(parseAmountToCents('450,00'), 45000);
    assert.equal(parseAmountToCents('R1 234,56'), 123456);
    assert.equal(parseAmountToCents('1,234.56'), 123456);
  });
  it('formats ZAR from cents', () => {
    assert.equal(formatZarFromCents(123456), 'R1,234.56');
  });
});

describe('trip reasons', () => {
  it('rejects only-meeting / only-client', () => {
    assert.ok(tripReasonError('meeting'));
    assert.ok(tripReasonError('Client'));
    assert.ok(tripReasonError('business'));
    assert.ok(tripReasonError('work'));
    assert.equal(tripReasonError('Site visit for Botha Plumbing'), null);
  });
});

describe('vat', () => {
  it('hides VAT when not registered and requires it when registered', () => {
    assert.equal(expenseVatFieldsRequired('none'), false);
    assert.equal(expenseVatFieldsRequired('voluntary'), true);
    assert.equal(expenseVatFieldsRequired('compulsory'), true);
  });
});

describe('caps', () => {
  it('blocks free 2nd business, 2nd vehicle, 4th recurring, 6th asset', () => {
    assert.equal(wouldExceedCap('free', 'businesses', 1), true);
    assert.equal(wouldExceedCap('free', 'vehicles', 1), true);
    assert.equal(wouldExceedCap('free', 'recurring', 3), true);
    assert.equal(wouldExceedCap('free', 'assets', 5), true);
    assert.equal(secondPhotoAllowed('free'), false);
  });
  it('blocks paid 4th active business and 4th vehicle', () => {
    assert.equal(wouldExceedCap('paid', 'businesses', 3), true);
    assert.equal(wouldExceedCap('paid', 'vehicles', 3), true);
    assert.equal(wouldExceedCap('paid', 'businesses', 2), false);
  });
  it('does not count archived businesses (caller passes active count only)', () => {
    assert.equal(wouldExceedCap('free', 'businesses', 0), false);
  });
});

describe('credits', () => {
  const freeState = (used: number, month = '2026-09'): CreditState => ({
    plan: 'free',
    monthKey: month,
    includedUsedThisMonth: used,
    purchasedLots: [],
  });

  it('21st free AI read cannot call the model', () => {
    assert.equal(canCallVision(freeState(20), '2026-09-21'), false);
    assert.equal(canCallVision(freeState(19), '2026-09-21'), true);
  });

  it('201st paid AI read cannot call the model unless purchased credits remain', () => {
    const paidEmpty: CreditState = {
      plan: 'paid',
      monthKey: '2026-09',
      includedUsedThisMonth: 200,
      purchasedLots: [],
    };
    assert.equal(canCallVision(paidEmpty, '2026-09-21'), false);
    const paidWithPack: CreditState = {
      ...paidEmpty,
      purchasedLots: [
        {
          id: 'lot1',
          kind: 'purchase',
          delta: 100,
          remaining: 100,
          expiresAt: '2027-09-21',
          createdAt: '2026-09-21T00:00:00.000Z',
        },
      ],
    };
    assert.equal(canCallVision(paidWithPack, '2026-09-21'), true);
    assert.equal(planAiSpend(paidWithPack, '2026-09-21').ok, true);
    assert.equal(planAiSpend(paidWithPack, '2026-09-21').ok && planAiSpend(paidWithPack, '2026-09-21').from, 'purchased');
  });

  it('R50 pack is 100 credits for 12 months', () => {
    assert.equal(PURCHASE_PACK.credits, 100);
    assert.equal(PURCHASE_PACK.amountZarCents, 5000);
    assert.equal(purchasePackExpiresOn('2026-09-21'), '2027-09-21');
  });

  it('included credits reset on calendar month; purchased do not', () => {
    const state: CreditState = {
      plan: 'free',
      monthKey: '2026-08',
      includedUsedThisMonth: 20,
      purchasedLots: [
        {
          id: 'lot1',
          kind: 'purchase',
          delta: 100,
          remaining: 40,
          expiresAt: '2027-08-01',
          createdAt: '2026-08-01T00:00:00.000Z',
        },
      ],
    };
    assert.equal(includedRemaining(state, '2026-09'), PLAN_CAPS.free.includedAiReads);
    assert.equal(canCallVision(state, '2026-09-01'), true);
    assert.equal(planAiSpend(state, '2026-09-01').from, 'included');
  });

  it('spends included monthly first, then earliest-expiring purchased', () => {
    const state: CreditState = {
      plan: 'paid',
      monthKey: '2026-09',
      includedUsedThisMonth: 200,
      purchasedLots: [
        {
          id: 'later',
          kind: 'purchase',
          delta: 100,
          remaining: 10,
          expiresAt: '2027-12-01',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'sooner',
          kind: 'purchase',
          delta: 100,
          remaining: 10,
          expiresAt: '2027-01-01',
          createdAt: '2026-06-01T00:00:00.000Z',
        },
      ],
    };
    const plan = planAiSpend(state, '2026-09-21');
    assert.equal(plan.ok, true);
    if (plan.ok) assert.equal(plan.lotId, 'sooner');
  });
});

describe('duplicates and poor photos', () => {
  it('flags same day + amount + vendor', () => {
    assert.equal(
      isDuplicateExpense({
        date: '2026-09-21',
        amountCents: 45000,
        vendor: 'Engen',
        existing: [{ date: '2026-09-21', amountCents: 45000, vendor: 'Engen' }],
      }),
      true,
    );
  });
  it('marks small images as poor photos', () => {
    assert.equal(isPoorPhoto({ uri: 'x', width: 100, height: 100 }), true);
    assert.equal(isPoorPhoto({ uri: 'x', width: 1600, height: 1200 }), false);
  });
});

describe('vehicles and home office', () => {
  it('labels nickname · REG', () => {
    assert.equal(vehicleListLabel({ nickname: 'Bakkie', registration: 'CA 123-456' }), 'Bakkie · CA 123-456');
    assert.equal(vehicleListLabel({ registration: 'CA 123-456' }), 'CA 123-456');
  });
  it('stores percent only', () => {
    assert.equal(homeOfficePercent(100, 12), 12);
  });
});

describe('periods', () => {
  it('free export window is this month + previous month', () => {
    const today = new Date(2026, 8, 21);
    const window = freeExportWindow(today);
    assert.equal(window.start, '2026-08-01');
    assert.equal(window.end, '2026-09-30');
    assert.equal(periodFullyInside({ start: '2026-07-01', end: '2026-07-31' }, window), false);
    assert.equal(periodFullyInside({ start: '2026-09-01', end: '2026-09-30' }, window), true);
  });
  it('computes FY when year-end is February', () => {
    const range = fyRange(new Date(2026, 8, 21), 2);
    assert.equal(range.start, '2026-03-01');
    assert.equal(range.end, '2027-02-28');
  });
  it('accepts real calendar dates only', () => {
    assert.equal(isIsoDate('2026-09-21'), true);
    assert.equal(isIsoDate('21/09/2026'), false);
    assert.equal(isIsoDate('2026-02-31'), false);
    assert.equal(isIsoDate('2026-9-1'), false);
  });
  it('keeps an unapplied custom period on this month', () => {
    const today = new Date(2026, 8, 22);
    const range = resolveDashboardRange('custom', null, 2, today);
    assert.equal(range.start, '2026-09-01');
    assert.equal(range.end, '2026-09-30');
  });
});

describe('extractReceipt port', () => {
  it('can swap the vision vendor', async () => {
    let called = 0;
    setVisionPort({
      async extractReceipt() {
        called += 1;
        return { poorPhoto: false, amountCents: 1000 };
      },
    });
    const result = await extractReceipt({ uri: 'file://a.jpg' });
    assert.equal(called, 1);
    assert.equal(result.amountCents, 1000);
  });
});

describe('categories', () => {
  it('suggests expense labels once typing starts', () => {
    assert.deepEqual(suggestCategories(''), []);
    assert.deepEqual(suggestCategories('   '), []);
    const fuel = suggestCategories('fuel').map((row) => row.label);
    assert.ok(fuel.includes('Travel / fuel'));
    const soft = suggestCategories('soft').map((row) => row.id);
    assert.deepEqual(soft, ['software_subs']);
    assert.equal(isCategory('software_subs'), true);
  });
});

describe('locked copy', () => {
  it('keeps disclaimer and privacy verbatim', () => {
    assert.match(COPY.disclaimer, /not accounting software/);
    assert.match(COPY.privacy, /does not sell your information/);
    assert.equal(COPY.paywallYear, 'Unlock the year pack — R99 / month.');
    assert.equal(COPY.exampleRow, 'Example — delete me');
  });
});
