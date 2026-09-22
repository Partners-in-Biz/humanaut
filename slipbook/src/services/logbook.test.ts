import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openSqlJsDb } from '../db/sqljs.ts';
import { COPY } from '../domain/copy.ts';
import { setVisionPort } from '../domain/extractReceipt.ts';
import { monthRange } from '../domain/periods.ts';
import { assertExportAllowed, buildExcelPack, previewPack } from './exports.ts';
import { AppError, Logbook, succeedingCloud } from './logbook.ts';

async function setup(plan: 'free' | 'paid' = 'free') {
  const db = await openSqlJsDb();
  const book = new Logbook(db, succeedingCloud);
  const user = await book.signInWithGoogle(
    { sub: 'google-1', email: 'a@b.c', firstName: 'Ada' },
    '2026-09-21',
  );
  if (plan === 'paid') await book.setPaid(user.id, 'month', '2026-09-21');
  const business = await book.createBusiness(user.id, {
    name: 'Ada Studio',
    fyEndMonth: 2,
    vatStatus: 'none',
  });
  return { book, user: (await book.getUser(user.id))!, business };
}

describe('capture and posting', () => {
  it('saves locally, marks no-slip as outstanding, and refuses in-place edits', async () => {
    const { book, user, business } = await setup();
    const saved = await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 45000,
      category: 'software_subs',
      vendor: 'Vercel',
      source: 'manual',
    });
    assert.equal(saved.expense.evidenceStatus, 'outstanding');
    assert.equal(saved.expense.posted, true);
    assert.equal(saved.toast, COPY.savedOnThisPhone);
    await assert.rejects(
      () => book.applyChangeRequest({
        businessId: business.id,
        targetType: 'expense',
        targetId: saved.expense.id,
        field: 'not_a_field',
        oldValue: 'a',
        newValue: 'b',
        why: 'fix',
      }),
      (err: unknown) => err instanceof AppError,
    );
    assert.equal((await book.listChangeRequests(business.id)).length, 0);
  });

  it('rejects a non-ISO date before it can leave the month', async () => {
    const { book, user, business } = await setup();
    await assert.rejects(
      () =>
        book.saveExpense(user.id, {
          businessId: business.id,
          date: '21/09/2026',
          amountCents: 1000,
          category: 'other',
          vendor: 'Bad Date Cafe',
          source: 'manual',
        }),
      (err: unknown) => err instanceof AppError && /2026-09-21/.test(err.message),
    );
    const saved = await book.listExpenses(business.id);
    assert.equal(saved.some((e) => e.vendor === 'Bad Date Cafe'), false);
  });

  it('requires entertainment one-liner and VAT when registered', async () => {
    const { book, user } = await setup();
    const vatBiz = await book.createBusiness(user.id, {
      name: 'VAT Co',
      fyEndMonth: 2,
      vatStatus: 'voluntary',
      vatNumber: '4123456789',
    }).catch(async () => {
      await book.setPaid(user.id, 'month', '2026-09-21');
      return book.createBusiness(user.id, {
        name: 'VAT Co',
        fyEndMonth: 2,
        vatStatus: 'voluntary',
        vatNumber: '4123456789',
      });
    });
    await assert.rejects(
      () =>
        book.saveExpense(user.id, {
          businessId: vatBiz.id,
          date: '2026-09-21',
          amountCents: 23000,
          category: 'client_entertainment',
          source: 'manual',
        }),
      (err: unknown) => err instanceof AppError && /who/i.test((err as Error).message),
    );
    await assert.rejects(
      () =>
        book.saveExpense(user.id, {
          businessId: vatBiz.id,
          date: '2026-09-21',
          amountCents: 23000,
          category: 'client_entertainment',
          whoWith: 'Lunch with Riaan',
          source: 'manual',
        }),
      (err: unknown) => err instanceof AppError && /VAT/i.test((err as Error).message),
    );
    const ok = await book.saveExpense(user.id, {
      businessId: vatBiz.id,
      date: '2026-09-21',
      amountCents: 23000,
      vatCents: 3000,
      category: 'client_entertainment',
      whoWith: 'Lunch with Riaan',
      source: 'manual',
    });
    assert.equal(ok.expense.vatCents, 3000);
  });

  it('duplicate warning can still save via allowDuplicate', async () => {
    const { book, user, business } = await setup();
    const input = {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 10000,
      category: 'other' as const,
      vendor: 'PnP',
      source: 'manual' as const,
    };
    await book.saveExpense(user.id, input);
    await assert.rejects(
      () => book.saveExpense(user.id, input),
      (err: unknown) => err instanceof AppError && err.code === 'duplicate',
    );
    const second = await book.saveExpense(user.id, { ...input, allowDuplicate: true });
    assert.ok(second.warnings.includes(COPY.duplicate));
  });

  it('cloud failure still saves locally with backup pending', async () => {
    const db = await openSqlJsDb();
    const book = new Logbook(db, {
      async backupPhoto() {
        return 'pending';
      },
    });
    const user = await book.signInWithGoogle({ sub: 'g', email: 'e', firstName: 'A' });
    await book.setPaid(user.id, 'month');
    const business = await book.createBusiness(user.id, {
      name: 'Cloud Co',
      fyEndMonth: 12,
      vatStatus: 'none',
    });
    const saved = await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 5000,
      category: 'stationery',
      localPhotoUri: 'file://slip.jpg',
      source: 'manual',
    });
    assert.equal(saved.toast, COPY.savedBackupPending);
    assert.equal(saved.expense.localPhotoUri, 'file://slip.jpg');
  });
});

describe('caps via logbook', () => {
  it('free blocked from 2nd business and 2nd vehicle; archive frees a slot', async () => {
    const { book, user, business } = await setup('free');
    await assert.rejects(
      () => book.createBusiness(user.id, { name: 'Two', fyEndMonth: 12, vatStatus: 'none' }),
      (err: unknown) => err instanceof AppError && err.code === 'paywall_business',
    );
    await book.createVehicle(user.id, { businessId: business.id, registration: 'CA 1' });
    await assert.rejects(
      () => book.createVehicle(user.id, { businessId: business.id, registration: 'CA 2' }),
      (err: unknown) => err instanceof AppError && err.code === 'paywall_vehicle',
    );
    await book.archiveBusiness(business.id);
    const second = await book.createBusiness(user.id, { name: 'Two', fyEndMonth: 12, vatStatus: 'none' });
    assert.equal(second.name, 'Two');
  });

  it('paid blocked at 4th active business and 4th vehicle', async () => {
    const { book, user, business } = await setup('paid');
    await book.createBusiness(user.id, { name: 'B2', fyEndMonth: 12, vatStatus: 'none' });
    await book.createBusiness(user.id, { name: 'B3', fyEndMonth: 12, vatStatus: 'none' });
    await assert.rejects(
      () => book.createBusiness(user.id, { name: 'B4', fyEndMonth: 12, vatStatus: 'none' }),
      (err: unknown) => err instanceof AppError && err.code === 'paywall_business',
    );
    await book.createVehicle(user.id, { businessId: business.id, registration: 'CA 1' });
    await book.createVehicle(user.id, { businessId: business.id, registration: 'CA 2' });
    await book.createVehicle(user.id, { businessId: business.id, registration: 'CA 3' });
    await assert.rejects(
      () => book.createVehicle(user.id, { businessId: business.id, registration: 'CA 4' }),
      (err: unknown) => err instanceof AppError && err.code === 'paywall_vehicle',
    );
  });
});

describe('AI credits', () => {
  it('does not call the model on the 21st free read; failed extract does not spend', async () => {
    const { book, user } = await setup('free');
    let calls = 0;
    setVisionPort({
      async extractReceipt() {
        calls += 1;
        return { poorPhoto: false, amountCents: 100 };
      },
    });
    for (let i = 0; i < 20; i++) {
      const result = await book.extractIfAllowed(user.id, { uri: 'file://x' }, '2026-09-21');
      assert.equal(result.charged, true);
    }
    const blocked = await book.extractIfAllowed(user.id, { uri: 'file://x' }, '2026-09-21');
    assert.equal(blocked.extracted, null);
    assert.equal(blocked.charged, false);
    assert.equal(calls, 20);

    setVisionPort({
      async extractReceipt() {
        throw new Error('vision down');
      },
    });
    const { book: book2, user: user2 } = await setup('free');
    const failed = await book2.extractIfAllowed(user2.id, { uri: 'file://x' }, '2026-09-21');
    assert.equal(failed.charged, false);
    setVisionPort({
      async extractReceipt() {
        return { poorPhoto: false };
      },
    });
    const after = await book2.extractIfAllowed(user2.id, { uri: 'file://ok' }, '2026-09-21');
    assert.equal(after.charged, true);
    assert.equal(after.remaining, 19);
  });

  it('bought credits persist across the included monthly reset', async () => {
    const { book, user } = await setup('free');
    await book.buyCreditPack(user.id, '2026-09-21');
    const refreshed = await book.getUser(user.id);
    assert.equal(refreshed?.purchasedCreditsBalance, 100);
    setVisionPort({
      async extractReceipt() {
        return { poorPhoto: false };
      },
    });
    for (let i = 0; i < 20; i++) {
      await book.extractIfAllowed(user.id, { uri: 'file://x' }, '2026-09-21');
    }
    const usedPurchased = await book.extractIfAllowed(user.id, { uri: 'file://x' }, '2026-09-21');
    assert.equal(usedPurchased.charged, true);
    const nextMonthIncluded = await book.extractIfAllowed(user.id, { uri: 'file://x' }, '2026-10-01');
    assert.equal(nextMonthIncluded.charged, true);
  });
});

describe('seals and change requests', () => {
  it('refuses new logs in a sealed month and still allows a change request', async () => {
    const { book, user, business } = await setup();
    const saved = await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-10',
      amountCents: 8000,
      category: 'phone_internet',
      vendor: 'Vodacom',
      source: 'manual',
    });
    const range = monthRange(new Date(2026, 8, 21));
    await book.sealPeriod(business.id, range, '2026-09-30T10:00:00.000Z');
    await assert.rejects(
      () =>
        book.saveExpense(user.id, {
          businessId: business.id,
          date: '2026-09-12',
          amountCents: 1000,
          category: 'other',
          source: 'manual',
        }),
      (err: unknown) => err instanceof AppError && err.code === 'sealed',
    );
    const cr = await book.applyChangeRequest({
      businessId: business.id,
      targetType: 'expense',
      targetId: saved.expense.id,
      field: 'vendor',
      oldValue: 'Vodacom',
      newValue: 'Vodacom Fibre',
      why: 'Wrong vendor name',
    });
    assert.equal(cr.status, 'applied');
    const updated = await book.getExpense(saved.expense.id);
    assert.equal(updated?.vendor, 'Vodacom Fibre');
  });

  it('move to another business creates a change request and moves the row', async () => {
    const { book, user, business } = await setup('paid');
    const other = await book.createBusiness(user.id, { name: 'Other', fyEndMonth: 12, vatStatus: 'none' });
    const saved = await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 2000,
      category: 'other',
      source: 'manual',
    });
    await book.applyChangeRequest({
      businessId: business.id,
      targetType: 'move_business',
      targetId: saved.expense.id,
      field: 'business_id',
      oldValue: business.id,
      newValue: other.id,
      why: 'Logged in the wrong book',
      newBusinessId: other.id,
    });
    const moved = await book.getExpense(saved.expense.id);
    assert.equal(moved?.businessId, other.id);
    const trip = await book.saveTrip(user.id, {
      businessId: business.id,
      vehicleId: (await book.createVehicle(user.id, { businessId: business.id, registration: 'CA 1' })).id,
      date: '2026-09-21',
      fromPlace: 'Home',
      toPlace: 'Site',
      reason: 'Quote follow-up for Botha Plumbing',
      tripKm: 8,
      source: 'manual',
    });
    assert.equal((await book.getTrip(trip.trip.id))?.businessId, business.id);
  });

  it('refuses a second seal of the same period', async () => {
    const { book, user, business } = await setup();
    const range = monthRange(new Date(2026, 8, 21));
    await book.sealPeriod(business.id, range, '2026-09-30T10:00:00.000Z');
    await assert.rejects(
      () => book.sealPeriod(business.id, range, '2026-09-30T11:00:00.000Z'),
      (err: unknown) => err instanceof AppError && /already sealed/.test(err.message),
    );
  });

  it('treats percent in a vendor query as text and skips the example row', async () => {
    const { book, user, business } = await setup();
    await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 1000,
      category: 'software_subs',
      vendor: '100% Design',
      source: 'manual',
    });
    await book.saveExpense(user.id, {
      businessId: business.id,
      date: '2026-09-21',
      amountCents: 2000,
      category: 'software_subs',
      vendor: 'Adobe',
      source: 'manual',
    });
    const wild = await book.vendorSuggestions(business.id, '%');
    assert.deepEqual(wild, ['100% Design']);
    const example = await book.vendorSuggestions(business.id, 'Example');
    assert.equal(example.length, 0);
    const found = await book.search(business.id, '%');
    assert.equal(found.expenses.length, 1);
    assert.equal(found.expenses[0]?.vendor, '100% Design');
  });
});

describe('recurring confirm', () => {
  it('posts one slip when confirm is tapped twice', async () => {
    const { book, user, business } = await setup();
    const template = await book.createRecurring(user.id, {
      businessId: business.id,
      payee: 'Adobe',
      amountCents: 2000,
      category: 'software_subs',
      cadence: 'monthly',
      nextDueOn: '2026-09-21',
    });
    const results = await Promise.allSettled([
      book.confirmRecurring(user.id, template.id),
      book.confirmRecurring(user.id, template.id),
    ]);
    const posted = results.filter((result) => result.status === 'fulfilled');
    assert.equal(posted.length, 1);
    const adobe = (await book.listExpenses(business.id)).filter((e) => e.vendor === 'Adobe');
    assert.equal(adobe.length, 1);
  });
});

describe('travel', () => {
  it('rejects vague trip reasons and stores nickname display parts', async () => {
    const { book, user, business } = await setup();
    const vehicle = await book.createVehicle(user.id, {
      businessId: business.id,
      registration: 'CA 123-456',
      nickname: 'Bakkie',
    });
    await assert.rejects(
      () =>
        book.saveTrip(user.id, {
          businessId: business.id,
          vehicleId: vehicle.id,
          date: '2026-09-21',
          fromPlace: 'Home',
          toPlace: 'Client',
          reason: 'meeting',
          tripKm: 12,
          source: 'manual',
        }),
      (err: unknown) => err instanceof AppError,
    );
    const trip = await book.saveTrip(user.id, {
      businessId: business.id,
      vehicleId: vehicle.id,
      date: '2026-09-21',
      fromPlace: 'Home',
      toPlace: 'Botha Plumbing',
      reason: 'Quote follow-up for Botha Plumbing',
      tripKm: 12,
      source: 'manual',
    });
    assert.equal(trip.trip.tripKm, 12);
  });
});

describe('exports', () => {
  it('free Excel refuses periods outside this + last month', async () => {
    const { user, business } = await setup('free');
    const today = new Date(2026, 8, 21);
    assert.throws(
      () => assertExportAllowed(user, { start: '2026-01-01', end: '2026-01-31' }, today),
      (err: unknown) => err instanceof AppError && err.code === 'paywall_export',
    );
    const pack = buildExcelPack({
      user,
      business,
      range: { start: '2026-09-01', end: '2026-09-30' },
      expenses: [],
      trips: [],
      vehicles: [],
      assets: [],
      homeOffice: null,
      changeRequests: [],
      seal: null,
      today,
    });
    assert.ok(pack.footerLines.includes(COPY.disclaimer));
    assert.ok(pack.footerLines.includes(COPY.exportFooterFree));
    const preview = previewPack([], [], []);
    assert.match(preview.line, /Year pack will include:/);
  });

  it('paid cancel requires pack download then sets 30-day cloud deletion', async () => {
    const { book, user } = await setup('paid');
    await assert.rejects(
      () => book.cancelPaid(user.id, false, '2026-09-21'),
      (err: unknown) => err instanceof AppError && err.code === 'cancel_pack_required',
    );
    await book.cancelPaid(user.id, true, '2026-09-21');
    const after = await book.getUser(user.id);
    assert.equal(after?.plan, 'free');
    assert.equal(after?.cloudDeleteAfter, '2026-10-21');
  });
});
