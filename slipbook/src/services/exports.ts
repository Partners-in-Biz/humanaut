import { COPY } from '@/domain/copy';
import { CATEGORY_LABELS } from '@/domain/categories';
import { formatZarFromCents, formatZarPlain } from '@/domain/money';
import { freeExportWindow, periodFullyInside } from '@/domain/periods';
import type { Asset, Business, ChangeRequest, Expense, HomeOffice, PeriodSeal, Trip, User, Vehicle } from '@/domain/types';
import { vehicleListLabel } from '@/domain/vehicles';
import { AppError } from '@/services/logbook';

export type ExportRange = { start: string; end: string };

export type PackPreview = {
  slips: number;
  trips: number;
  assets: number;
  noPhoto: number;
  line: string;
};

export function assertExportAllowed(user: User, range: ExportRange, today = new Date()): void {
  if (user.plan === 'paid') return;
  const window = freeExportWindow(today);
  if (!periodFullyInside(range, window)) {
    throw new AppError('paywall_export', COPY.paywallYear);
  }
}

export function previewPack(
  expenses: Expense[],
  trips: Trip[],
  assets: Asset[],
): PackPreview {
  const real = expenses.filter((e) => !e.isExample);
  const noPhoto = real.filter((e) => e.evidenceStatus === 'outstanding').length;
  const slips = real.length;
  return {
    slips,
    trips: trips.length,
    assets: assets.length,
    noPhoto,
    line: COPY.packPreview(slips, trips.length, assets.length, noPhoto),
  };
}

export type ExcelSheet = { name: string; rows: (string | number | null)[][] };

export type ExcelPack = {
  sheets: ExcelSheet[];
  footerLines: string[];
};

function expenseBaseRow(e: Expense): (string | number | null)[] {
  return [
    e.date,
    e.vendor,
    CATEGORY_LABELS[e.category],
    formatZarPlain(e.amountCents),
    e.vatCents == null ? null : formatZarPlain(e.vatCents),
    e.notes,
    e.localPhotoUri ? 'yes' : 'no',
    e.evidenceStatus === 'outstanding' ? 'yes' : 'no',
    e.clientJob,
  ];
}

export function buildExcelPack(input: {
  user: User;
  business: Business;
  range: ExportRange;
  expenses: Expense[];
  trips: Trip[];
  vehicles: Vehicle[];
  assets: Asset[];
  homeOffice: HomeOffice | null;
  changeRequests: ChangeRequest[];
  seal: PeriodSeal | null;
  today?: Date;
}): ExcelPack {
  assertExportAllowed(input.user, input.range, input.today);
  const expenses = input.expenses.filter((e) => !e.isExample);
  const vehicleById = new Map(input.vehicles.map((v) => [v.id, v]));
  const footerLines: string[] = [COPY.disclaimer];
  if (input.user.plan === 'free') footerLines.push(COPY.exportFooterFree);
  if (input.seal) {
    footerLines.unshift(
      `Sealed ${input.seal.periodStart}–${input.seal.periodEnd} · ${input.seal.slipCount} slips · ${input.seal.tripCount} trips · ${formatZarFromCents(input.seal.totalCents)} · sent ${input.seal.markedSentAt.slice(0, 10)}`,
    );
  }

  const expenseHeader = [
    'Date',
    'Vendor',
    'Category',
    'Amount (ZAR)',
    'VAT amount',
    'Notes',
    'Receipt on device',
    'Evidence outstanding',
    'Client/job',
  ];
  const tripHeader = [
    'Date',
    'Vehicle nickname',
    'Registration',
    'From',
    'To',
    'Reason',
    'Opening km',
    'Closing km',
    'Trip km',
  ];

  const expensesSheet: ExcelSheet = {
    name: 'Expenses',
    rows: [
      expenseHeader.concat(
        input.user.plan === 'paid'
          ? ['Who', 'Payment method', 'Billable', 'Split %', 'Linked trip', 'Receipt file name', 'Change-request flag']
          : [],
      ),
      ...expenses.map((e) => {
        const base = expenseBaseRow(e);
        if (input.user.plan !== 'paid') return base;
        const changed = input.changeRequests.some((c) => c.targetId === e.id);
        return base.concat([
          e.whoWith,
          e.paymentMethod,
          e.billable ? 'yes' : 'no',
          e.splitBusinessPercent,
          e.linkedTripId,
          receiptFileName(e),
          changed ? 'yes' : 'no',
        ]);
      }),
    ],
  };

  const tripsSheet: ExcelSheet = {
    name: 'Trips',
    rows: [
      tripHeader.concat(input.user.plan === 'paid' ? ['Make', 'Model', 'Linked expense'] : []),
      ...input.trips.map((t) => {
        const v = vehicleById.get(t.vehicleId);
        const base = [
          t.date,
          v?.nickname ?? null,
          v?.registration ?? '',
          t.fromPlace,
          t.toPlace,
          t.reason,
          t.openKm,
          t.closeKm,
          t.tripKm,
        ];
        if (input.user.plan !== 'paid') return base;
        return base.concat([v?.make ?? null, v?.model ?? null, t.linkedExpenseId]);
      }),
    ],
  };

  const sheets: ExcelSheet[] = [expensesSheet, tripsSheet];

  if (input.user.plan === 'paid') {
    const totalsByCategory = new Map<string, number>();
    for (const e of expenses) {
      totalsByCategory.set(e.category, (totalsByCategory.get(e.category) ?? 0) + e.amountCents);
    }
    sheets.unshift({
      name: 'Cover',
      rows: [
        ['SlipBook'],
        [input.business.name],
        [input.business.tradingName],
        [`VAT: ${input.business.vatStatus}${input.business.vatNumber ? ` · ${input.business.vatNumber}` : ''}`],
        [`Period: ${input.range.start} — ${input.range.end}`],
        [`Slips: ${expenses.length}`],
        [`Trips: ${input.trips.length}`],
        [`Assets: ${input.assets.length}`],
        [`Missing photos: ${expenses.filter((e) => e.evidenceStatus === 'outstanding').length}`],
        [`Total: ${formatZarFromCents(expenses.reduce((s, e) => s + e.amountCents, 0))}`],
        input.seal
          ? [
              `Sealed ${input.seal.periodStart}–${input.seal.periodEnd} · ${input.seal.slipCount} slips · ${input.seal.tripCount} trips · ${formatZarFromCents(input.seal.totalCents)} · sent ${input.seal.markedSentAt.slice(0, 10)}`,
            ]
          : ['Not sealed'],
        [COPY.disclaimer],
      ],
    });
    sheets.push({
      name: 'Category summary',
      rows: [
        ['Category', 'Amount (ZAR)'],
        ...[...totalsByCategory.entries()].map(([cat, cents]) => [
          CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS] ?? cat,
          formatZarPlain(cents),
        ]),
      ],
    });
    sheets.push({
      name: 'Assets',
      rows: [
        ['Label', 'Cost (ZAR)', 'In use on', 'Serial', 'Supplier', 'Notes'],
        ...input.assets.map((a) => [
          a.label,
          formatZarPlain(a.costCents),
          a.inUseOn,
          a.serial,
          a.supplier,
          a.notes,
        ]),
      ],
    });
    sheets.push({
      name: 'Home office',
      rows: [
        ['Home m²', 'Office m²', '%', 'Notes'],
        input.homeOffice
          ? [
              input.homeOffice.homeM2,
              input.homeOffice.officeM2,
              Number(input.homeOffice.percent.toFixed(2)),
              input.homeOffice.notes,
            ]
          : ['Not set', null, null, null],
      ],
    });
    sheets.push({
      name: 'Change requests',
      rows: [
        ['When', 'Target', 'Field', 'Old', 'New', 'Why'],
        ...input.changeRequests.map((c) => [
          c.createdAt,
          `${c.targetType}:${c.targetId}`,
          c.field,
          c.oldValue,
          c.newValue,
          c.why,
        ]),
      ],
    });
  }

  return { sheets, footerLines };
}

export function receiptFileName(expense: Expense): string {
  const vendor = (expense.vendor ?? 'slip').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${expense.date}_${vendor || 'slip'}_${expense.id.slice(0, 8)}.jpg`;
}

export function buildPdfHtml(input: {
  user: User;
  business: Business;
  range: ExportRange;
  expenses: Expense[];
  trips: Trip[];
  seal: PeriodSeal | null;
  vehicles: Vehicle[];
}): string {
  const expenses = input.expenses.filter((e) => !e.isExample);
  const total = expenses.reduce((s, e) => s + e.amountCents, 0);
  const sealLine = input.seal
    ? `Sealed ${input.seal.periodStart}–${input.seal.periodEnd} · ${input.seal.slipCount} slips · ${input.seal.tripCount} trips · ${formatZarFromCents(input.seal.totalCents)} · sent ${input.seal.markedSentAt.slice(0, 10)}`
    : '';
  const freeNote = input.user.plan === 'free' ? `<p>${COPY.exportFooterFree}</p>` : '';
  const items =
    input.user.plan === 'paid'
      ? expenses
          .map(
            (e) =>
              `<tr><td>${e.date}</td><td>${escapeHtml(e.vendor ?? '')}</td><td>${escapeHtml(CATEGORY_LABELS[e.category])}</td><td>${formatZarFromCents(e.amountCents)}</td></tr>`,
          )
          .join('')
      : '';
  const itemTable =
    input.user.plan === 'paid'
      ? `<table><thead><tr><th>Date</th><th>Vendor</th><th>Category</th><th>Amount</th></tr></thead><tbody>${items}</tbody></table>`
      : '';

  return `<!doctype html><html><head><meta charset="utf-8" />
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif; color: #0B1F33; padding: 32px; background: #F7F9FC; }
    h1 { font-size: 28px; margin: 0 0 8px; color: #163A5F; }
    .meta { color: #5C6B7A; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 12px; }
    th, td { text-align: left; padding: 6px 4px; border-bottom: 1px solid #D7DEE6; }
    .disclaimer { margin-top: 32px; font-size: 11px; line-height: 1.4; }
  </style></head><body>
    <h1>SlipBook</h1>
    <p class="meta">${escapeHtml(input.business.name)} · ${input.range.start} — ${input.range.end}</p>
    <p>Slips ${expenses.length} · Trips ${input.trips.length} · ${formatZarFromCents(total)}</p>
    ${sealLine ? `<p>${escapeHtml(sealLine)}</p>` : ''}
    ${itemTable}
    ${freeNote}
    <p class="disclaimer">${COPY.disclaimer}</p>
  </body></html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
