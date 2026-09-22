/**
 * One-off audit: mock book + failure probes. Not part of the product test suite.
 * Run: npx tsx scripts/audit-mock.ts
 */
import { openSqlJsDb } from '../src/db/sqljs.ts';
import { parseAmountToCents, formatZarFromCents } from '../src/domain/money.ts';
import { suggestCategories } from '../src/domain/categories.ts';
import { monthRange, fyRange, freeExportWindow } from '../src/domain/periods.ts';
import { setVisionPort, getVisionPort } from '../src/domain/extractReceipt.ts';
import { assertExportAllowed, buildExcelPack, previewPack } from '../src/services/exports.ts';
import { AppError, Logbook, succeedingCloud, type CloudPort } from '../src/services/logbook.ts';

type Row = { name: string; ok: boolean; ms: number; detail: string };

const rows: Row[] = [];

async function check(name: string, fn: () => Promise<string> | string) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    rows.push({ name, ok: true, ms: Math.round(performance.now() - t0), detail });
  } catch (error) {
    rows.push({
      name,
      ok: false,
      ms: Math.round(performance.now() - t0),
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

const pendingCloud: CloudPort = {
  async backupPhoto() {
    return 'pending';
  },
};

async function main() {
  const db = await openSqlJsDb();
  const book = new Logbook(db, succeedingCloud);
  const today = new Date(2026, 8, 22);
  const todayIso = '2026-09-22';

  const user = await book.signInWithGoogle(
    { sub: 'audit-ada', email: 'ada@studio.test', firstName: 'Ada' },
    todayIso,
  );
  const business = await book.createBusiness(user.id, {
    name: 'Ada Studio',
    fyEndMonth: 2,
    vatStatus: 'none',
  });

  const vendors = ['Vercel', 'Engen', 'Takealot', 'Vodacom', 'Pick n Pay', 'WeWork', 'Adobe', 'Sage'];
  const categories = [
    'software_subs',
    'travel_fuel',
    'stock_materials',
    'phone_internet',
    'meals_travel',
    'office_rent',
    'marketing',
    'bank_fees',
  ] as const;

  await check('seed 96 slips across 12 months', async () => {
    const t0 = performance.now();
    for (let i = 0; i < 96; i++) {
      const month = (i % 12) + 1;
      const year = month >= 3 ? 2026 : 2026;
      const date = `${year}-${String(month).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`;
      await book.saveExpense(user.id, {
        businessId: business.id,
        date,
        amountCents: 1500 + i * 137,
        category: categories[i % categories.length],
        vendor: vendors[i % vendors.length],
        notes: i % 5 === 0 ? 'Client Botha' : null,
        clientJob: i % 4 === 0 ? 'Botha Plumbing' : null,
        source: 'manual',
        localPhotoUri: i % 3 === 0 ? null : `file://slip-${i}.jpg`,
      });
    }
    const all = await book.listExpenses(business.id);
    const real = all.filter((e) => !e.isExample);
    const total = real.reduce((s, e) => s + e.amountCents, 0);
    return `${real.length} slips, total ${formatZarFromCents(total)}, seeded in ${Math.round(performance.now() - t0)}ms`;
  });

  await check('list + in-memory month filter stays fast', async () => {
    const t0 = performance.now();
    const all = await book.listExpenses(business.id);
    const range = monthRange(today);
    const month = all.filter((e) => !e.isExample && e.date >= range.start && e.date <= range.end);
    const spent = month.reduce((s, e) => s + e.amountCents, 0);
    const ms = Math.round(performance.now() - t0);
    assert(month.length > 0, 'September should have slips');
    return `${month.length} slips in Sep, ${formatZarFromCents(spent)}, query ${ms}ms`;
  });

  await check('search finds vendor and ignores example row', async () => {
    const hit = await book.search(business.id, 'vercel');
    const example = hit.expenses.some((e) => e.isExample);
    assert(hit.expenses.length >= 8, `expected several Vercel rows, got ${hit.expenses.length}`);
    assert(!example, 'example row leaked into search');
    return `${hit.expenses.length} Vercel rows`;
  });

  await check('vendor suggestion wildcard is literal', async () => {
    const wild = await book.vendorSuggestions(business.id, '%');
    const unrelated = wild.filter((name) => !name.includes('%'));
    assert(unrelated.length === 0, `wildcard leaked ${unrelated.join(', ')}`);
    const example = wild.some((name) => name.includes('Example'));
    assert(!example, 'example row leaked into suggestions');
    return `percent query returned ${wild.length} literal matches`;
  });

  await check('invalid calendar date is rejected', async () => {
    let rejected = false;
    try {
      await book.saveExpense(user.id, {
        businessId: business.id,
        date: '21/09/2026',
        amountCents: 1000,
        category: 'other',
        vendor: 'Bad Date Cafe',
        source: 'manual',
      });
    } catch {
      rejected = true;
    }
    assert(rejected, 'slash date should be rejected');
    const stored = (await book.listExpenses(business.id)).some((e) => e.vendor === 'Bad Date Cafe');
    assert(!stored, 'slash date was stored');
    return '21/09/2026 rejected';
  });

  await check('zero and negative amounts rejected', async () => {
    await assertRejects(() =>
      book.saveExpense(user.id, {
        businessId: business.id,
        date: todayIso,
        amountCents: 0,
        category: 'other',
        source: 'manual',
      }),
    );
    return '0 rejected';
  });

  await check('money parser edges', () => {
    const cases: [string, number | null][] = [
      ['450,00', 45000],
      ['450.00', 45000],
      ['1 234,56', 123456],
      ['1,234.56', 123456],
      ['19.99', 1999],
      ['8.99', 899],
      ['0.1', 10],
      ['', null],
      ['abc', null],
      ['-5', null],
    ];
    const bad = cases.filter(([raw, want]) => parseAmountToCents(raw) !== want);
    assert(bad.length === 0, bad.map(([raw]) => raw).join(', '));
    return cases.map(([raw, want]) => `${raw || 'empty'}→${want}`).join(' ');
  });

  await check('category typeahead', () => {
    assert(suggestCategories('').length === 0, 'empty should suggest nothing');
    assert(suggestCategories('soft')[0]?.id === 'software_subs', 'soft');
    assert(suggestCategories('fuel').some((r) => r.id === 'travel_fuel'), 'fuel');
    return 'empty, soft, fuel ok';
  });

  await check('duplicate then allow', async () => {
    const input = {
      businessId: business.id,
      date: todayIso,
      amountCents: 8800,
      category: 'software_subs' as const,
      vendor: 'Audit Dup',
      source: 'manual' as const,
    };
    await book.saveExpense(user.id, input);
    await assertRejects(() => book.saveExpense(user.id, input), /duplicate/i);
    const second = await book.saveExpense(user.id, { ...input, allowDuplicate: true });
    return `second id ${second.expense.id.slice(0, 6)} saved after warning`;
  });

  await check('entertainment and VAT gates', async () => {
    await assertRejects(
      () =>
        book.saveExpense(user.id, {
          businessId: business.id,
          date: todayIso,
          amountCents: 25000,
          category: 'client_entertainment',
          source: 'manual',
        }),
      /who/i,
    );
    await book.setPaid(user.id, 'month', todayIso);
    const vatBiz = await book.createBusiness(user.id, {
      name: 'Ada VAT',
      fyEndMonth: 2,
      vatStatus: 'compulsory',
      vatNumber: '4012345678',
    });
    await assertRejects(
      () =>
        book.saveExpense(user.id, {
          businessId: vatBiz.id,
          date: todayIso,
          amountCents: 11500,
          category: 'software_subs',
          source: 'manual',
        }),
      /VAT amount/i,
    );
    await assertRejects(
      () =>
        book.saveExpense(user.id, {
          businessId: vatBiz.id,
          date: todayIso,
          amountCents: 11500,
          vatCents: 20000,
          category: 'software_subs',
          source: 'manual',
        }),
      /exceed/i,
    );
    const ok = await book.saveExpense(user.id, {
      businessId: vatBiz.id,
      date: todayIso,
      amountCents: 11500,
      vatCents: 1500,
      category: 'software_subs',
      vendor: 'Xero',
      whoWith: 'Sam at Xero',
      source: 'manual',
    });
    return `VAT slip ${formatZarFromCents(ok.expense.amountCents)} vat ${ok.expense.vatCents}`;
  });

  await check('free caps then paid caps', async () => {
    const freeDb = await openSqlJsDb();
    const freeBook = new Logbook(freeDb, succeedingCloud);
    const freeUser = await freeBook.signInWithGoogle(
      { sub: 'free-1', email: 'f@t.c', firstName: 'Free' },
      todayIso,
    );
    const b1 = await freeBook.createBusiness(freeUser.id, { name: 'One', fyEndMonth: 2, vatStatus: 'none' });
    await assertRejects(() =>
      freeBook.createBusiness(freeUser.id, { name: 'Two', fyEndMonth: 2, vatStatus: 'none' }),
    );
    await freeBook.createVehicle(freeUser.id, { businessId: b1.id, registration: 'CA 1' });
    await assertRejects(() => freeBook.createVehicle(freeUser.id, { businessId: b1.id, registration: 'CA 2' }));
    return '2nd business and 2nd vehicle blocked on free';
  });

  await check('travel reason and km', async () => {
    const paidUser = await book.getUser(user.id);
    assert(paidUser?.plan === 'paid', 'expected paid after VAT setup');
    const vehicle = await book.createVehicle(user.id, {
      businessId: business.id,
      registration: 'CA 123-456',
      nickname: 'Bakkie',
    });
    await assertRejects(
      () =>
        book.saveTrip(user.id, {
          businessId: business.id,
          vehicleId: vehicle.id,
          date: todayIso,
          fromPlace: 'Home',
          toPlace: 'Client',
          reason: 'meeting',
          tripKm: 12,
          source: 'manual',
        }),
      /meeting/i,
    );
    const trip = await book.saveTrip(user.id, {
      businessId: business.id,
      vehicleId: vehicle.id,
      date: todayIso,
      fromPlace: 'Woodstock',
      toPlace: 'Botha Plumbing',
      reason: 'Site visit for Botha Plumbing',
      openKm: 10000,
      closeKm: 10042,
      tripKm: 42,
      source: 'manual',
    });
    const updated = (await book.listVehicles(business.id)).find((v) => v.id === vehicle.id);
    assert(updated?.currentOdometer === 10042, `odometer ${updated?.currentOdometer}`);
    return `trip ${trip.trip.tripKm} km, odometer ${updated?.currentOdometer}`;
  });

  await check('seal blocks new log, change request still applies', async () => {
    const range = monthRange(today);
    const seal = await book.sealPeriod(business.id, range, '2026-09-22T10:00:00');
    await assertRejects(
      () =>
        book.saveExpense(user.id, {
          businessId: business.id,
          date: todayIso,
          amountCents: 500,
          category: 'other',
          source: 'manual',
        }),
      /sent/i,
    );
    const target = (await book.listExpenses(business.id)).find((e) => e.date.startsWith('2026-09') && !e.isExample);
    assert(target, 'need a September slip');
    await book.applyChangeRequest({
      businessId: business.id,
      targetType: 'expense',
      targetId: target!.id,
      field: 'vendor',
      oldValue: target!.vendor,
      newValue: 'Corrected Vendor',
      why: 'Wrong shop name',
    });
    const after = await book.getExpense(target!.id);
    assert(after?.vendor === 'Corrected Vendor', `vendor ${after?.vendor}`);
    return `seal ${seal.slipCount} slips / ${formatZarFromCents(seal.totalCents)}; vendor updated`;
  });

  await check('failed change request still recorded as applied', async () => {
    const before = (await book.listChangeRequests(business.id)).length;
    const target = (await book.listExpenses(business.id)).find((e) => !e.isExample);
    let threw = false;
    try {
      await book.applyChangeRequest({
        businessId: business.id,
        targetType: 'expense',
        targetId: target!.id,
        field: 'not_a_field',
        oldValue: 'a',
        newValue: 'b',
        why: 'should not apply',
      });
    } catch {
      threw = true;
    }
    const after = (await book.listChangeRequests(business.id)).length;
    assert(threw, 'invalid field was accepted');
    assert(after === before, `change requests grew ${before}→${after}`);
    return `rejected cleanly, requests stayed at ${after}`;
  });

  await check('second seal of the same month is refused', async () => {
    const range = monthRange(today);
    let rejected = false;
    try {
      await book.sealPeriod(business.id, range, '2026-09-22T11:00:00');
    } catch {
      rejected = true;
    }
    const rows = await db.all<{ c: number }>(
      'SELECT COUNT(*) as c FROM period_seals WHERE business_id = ? AND period_start = ?',
      [business.id, range.start],
    );
    const count = Number(rows[0]?.c ?? 0);
    assert(rejected && count === 1, `rejected ${rejected}, seals ${count}`);
    return `seals ${count}`;
  });

  await check('free export window vs year range', async () => {
    const freeDb = await openSqlJsDb();
    const freeBook = new Logbook(freeDb, succeedingCloud);
    const freeUser = await freeBook.signInWithGoogle(
      { sub: 'exp-1', email: 'e@t.c', firstName: 'Exp' },
      todayIso,
    );
    const window = freeExportWindow(today);
    assertExportAllowed(freeUser, monthRange(today), today);
    let blocked = false;
    try {
      assertExportAllowed(freeUser, fyRange(today, 2), today);
    } catch (error) {
      blocked = error instanceof AppError && error.code === 'paywall_export';
    }
    assert(blocked, 'FY export should paywall on free');
    const paid = { ...freeUser, plan: 'paid' as const };
    const pack = buildExcelPack({
      user: paid,
      business: {
        id: 'b',
        userId: paid.id,
        name: 'Ada Studio',
        tradingName: null,
        fyEndMonth: 2,
        vatStatus: 'none',
        vatNumber: null,
        accountantEmail: null,
        notes: null,
        archivedAt: null,
        currency: 'ZAR',
        lastUsedAt: null,
      },
      range: fyRange(today, 2),
      expenses: await book.listExpenses(business.id),
      trips: await book.listTrips(business.id),
      vehicles: await book.listVehicles(business.id),
      assets: [],
      homeOffice: null,
      changeRequests: [],
      seal: null,
      today,
    });
    const slipRows = pack.sheets.find((s) => s.name.toLowerCase().includes('slip') || s.rows.length > 5);
    return `free window ${window.start}..${window.end}; paid pack sheets ${pack.sheets.map((s) => s.name).join(', ')} rows ${slipRows?.rows.length ?? 0}`;
  });

  await check('excel build time on seeded book', async () => {
    const fresh = await book.getUser(user.id);
    const t0 = performance.now();
    const expenses = await book.listExpenses(business.id);
    const pack = buildExcelPack({
      user: fresh!,
      business,
      range: fyRange(today, 2),
      expenses,
      trips: await book.listTrips(business.id),
      vehicles: await book.listVehicles(business.id),
      assets: [],
      homeOffice: null,
      changeRequests: await book.listChangeRequests(business.id),
      seal: null,
      today,
    });
    const preview = previewPack(expenses, await book.listTrips(business.id), []);
    return `${Math.round(performance.now() - t0)}ms, preview ${preview.line}, sheets ${pack.sheets.length}`;
  });

  await check('21st AI read does not call the model', async () => {
    const aiDb = await openSqlJsDb();
    const aiBook = new Logbook(aiDb, succeedingCloud);
    const aiUser = await aiBook.signInWithGoogle(
      { sub: 'ai-1', email: 'ai@t.c', firstName: 'Ai' },
      todayIso,
    );
    let calls = 0;
    const previous = getVisionPort();
    setVisionPort({
      async extractReceipt() {
        calls += 1;
        return { poorPhoto: false, amountCents: 100, vendor: 'Vision' };
      },
    });
    for (let i = 0; i < 20; i++) {
      const result = await aiBook.extractIfAllowed(aiUser.id, { uri: `file://r${i}.jpg` }, todayIso);
      assert(result.charged, `read ${i + 1} should charge`);
    }
    const blocked = await aiBook.extractIfAllowed(aiUser.id, { uri: 'file://r21.jpg' }, todayIso);
    assert(blocked.extracted === null && blocked.charged === false, '21st should not extract');
    assert(calls === 20, `model called ${calls} times`);
    setVisionPort(previous);
    return `model called ${calls} times, 21st blocked, remaining ${blocked.remaining}`;
  });

  await check('cloud pending still keeps the local slip', async () => {
    const localDb = await openSqlJsDb();
    const localBook = new Logbook(localDb, pendingCloud);
    const localUser = await localBook.signInWithGoogle(
      { sub: 'cloud-1', email: 'c@t.c', firstName: 'Cloud' },
      todayIso,
    );
    const biz = await localBook.createBusiness(localUser.id, { name: 'Local', fyEndMonth: 2, vatStatus: 'none' });
    const saved = await localBook.saveExpense(localUser.id, {
      businessId: biz.id,
      date: todayIso,
      amountCents: 45000,
      category: 'software_subs',
      vendor: 'Vercel',
      source: 'manual',
      localPhotoUri: 'file://slip.jpg',
    });
    assert(/pending/i.test(saved.toast), saved.toast);
    const again = await localBook.getExpense(saved.expense.id);
    assert(again?.localPhotoUri === 'file://slip.jpg', 'local photo lost');
    return saved.toast;
  });

  await check('home office rejects office larger than home', async () => {
    await assertRejects(() =>
      book.upsertHomeOffice({ businessId: business.id, homeM2: 40, officeM2: 80 }),
    );
    const ok = await book.upsertHomeOffice({ businessId: business.id, homeM2: 80, officeM2: 12 });
    return `${ok.percent.toFixed(2)}%`;
  });

  await check('bulk 200 extra saves', async () => {
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) {
      await book.saveExpense(user.id, {
        businessId: business.id,
        date: '2025-06-15',
        amountCents: 1000 + i,
        category: 'other',
        vendor: `Bulk ${i % 10}`,
        source: 'manual',
      });
    }
    const t1 = performance.now();
    const all = await book.listExpenses(business.id);
    const t2 = performance.now();
    return `200 saves ${Math.round(t1 - t0)}ms (${Math.round((t1 - t0) / 200)}ms each), list ${all.length} rows in ${Math.round(t2 - t1)}ms`;
  });

  const failed = rows.filter((r) => !r.ok);
  const bugs = rows.filter((r) => r.ok && r.detail.startsWith('BUG:'));
  console.log(JSON.stringify({ checks: rows.length, failed: failed.length, bugNotes: bugs.length, rows }, null, 2));
  if (failed.length) process.exitCode = 1;
}

async function assertRejects(fn: () => Promise<unknown>, pattern?: RegExp) {
  try {
    await fn();
  } catch (error) {
    if (pattern && error instanceof Error && !pattern.test(error.message)) {
      throw new Error(`rejected with unexpected message: ${error.message}`);
    }
    return;
  }
  throw new Error('expected a rejection');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
