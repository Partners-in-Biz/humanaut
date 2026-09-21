import type { Category } from '@/domain/categories';
import type { Plan } from '@/domain/caps';
import type {
  Asset,
  Business,
  ChangeRequest,
  CreditLedgerRow,
  Expense,
  HomeOffice,
  PeriodSeal,
  RecurringTemplate,
  Trip,
  User,
  Vehicle,
} from '@/domain/types';
import type { VatStatus } from '@/domain/vat';
import type { Db } from './types';

function bool(v: unknown): boolean {
  return v === 1 || v === true;
}

function num(v: unknown): number {
  return Number(v);
}

function str(v: unknown): string {
  return String(v);
}

function strOrNull(v: unknown): string | null {
  return v === null || v === undefined || v === '' ? null : String(v);
}

function intOrNull(v: unknown): number | null {
  return v === null || v === undefined || v === '' ? null : Number(v);
}

export function mapUser(row: Record<string, unknown>): User {
  return {
    id: str(row.id),
    googleSub: str(row.google_sub),
    email: str(row.email),
    firstName: str(row.first_name),
    plan: str(row.plan) as Plan,
    planRenewsAt: strOrNull(row.plan_renews_at),
    planCancelledAt: strOrNull(row.plan_cancelled_at),
    cloudDeleteAfter: strOrNull(row.cloud_delete_after),
    aiIncludedUsedThisMonth: num(row.ai_included_used_this_month),
    aiMonthKey: str(row.ai_month_key),
    purchasedCreditsBalance: num(row.purchased_credits_balance),
    firstExpenseSaved: bool(row.first_expense_saved),
    createdAt: str(row.created_at),
  };
}

export function mapBusiness(row: Record<string, unknown>): Business {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    name: str(row.name),
    tradingName: strOrNull(row.trading_name),
    fyEndMonth: num(row.fy_end_month),
    vatStatus: str(row.vat_status) as VatStatus,
    vatNumber: strOrNull(row.vat_number),
    accountantEmail: strOrNull(row.accountant_email),
    notes: strOrNull(row.notes),
    archivedAt: strOrNull(row.archived_at),
    currency: 'ZAR',
    lastUsedAt: strOrNull(row.last_used_at),
  };
}

export function mapVehicle(row: Record<string, unknown>): Vehicle {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    registration: str(row.registration),
    nickname: strOrNull(row.nickname),
    make: strOrNull(row.make),
    model: strOrNull(row.model),
    year: intOrNull(row.year),
    colour: strOrNull(row.colour),
    notes: strOrNull(row.notes),
    openingOdometerFy: intOrNull(row.opening_odometer_fy),
    closingOdometerFy: intOrNull(row.closing_odometer_fy),
    currentOdometer: intOrNull(row.current_odometer),
  };
}

export function mapExpense(row: Record<string, unknown>): Expense {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    date: str(row.date),
    amountCents: num(row.amount_cents),
    vatCents: intOrNull(row.vat_cents),
    amountIncludesVat: bool(row.amount_includes_vat),
    category: str(row.category) as Category,
    vendor: strOrNull(row.vendor),
    whoWith: strOrNull(row.who_with),
    clientJob: strOrNull(row.client_job),
    paymentMethod: strOrNull(row.payment_method),
    notes: strOrNull(row.notes),
    billable: bool(row.billable),
    splitBusinessPercent: num(row.split_business_percent),
    evidenceStatus: str(row.evidence_status) as Expense['evidenceStatus'],
    linkedTripId: strOrNull(row.linked_trip_id),
    sealedPeriodId: strOrNull(row.sealed_period_id),
    source: str(row.source) as Expense['source'],
    localPhotoUri: strOrNull(row.local_photo_uri),
    localPhotoUri2: strOrNull(row.local_photo_uri_2),
    cloudPhotoKey: strOrNull(row.cloud_photo_key),
    cloudPhotoKey2: strOrNull(row.cloud_photo_key_2),
    isExample: bool(row.is_example),
    posted: bool(row.posted),
    createdAt: str(row.created_at),
  };
}

export function mapTrip(row: Record<string, unknown>): Trip {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    vehicleId: str(row.vehicle_id),
    date: str(row.date),
    fromPlace: str(row.from_place),
    toPlace: str(row.to_place),
    reason: str(row.reason),
    openKm: intOrNull(row.open_km),
    closeKm: intOrNull(row.close_km),
    tripKm: num(row.trip_km),
    linkedExpenseId: strOrNull(row.linked_expense_id),
    notes: strOrNull(row.notes),
    clientJob: strOrNull(row.client_job),
    localOpenPhotoUri: strOrNull(row.local_open_photo_uri),
    localClosePhotoUri: strOrNull(row.local_close_photo_uri),
    cloudOpenPhotoKey: strOrNull(row.cloud_open_photo_key),
    cloudClosePhotoKey: strOrNull(row.cloud_close_photo_key),
    sealedPeriodId: strOrNull(row.sealed_period_id),
    source: str(row.source) as Trip['source'],
    createdAt: str(row.created_at),
  };
}

export function mapRecurring(row: Record<string, unknown>): RecurringTemplate {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    payee: str(row.payee),
    amountCents: num(row.amount_cents),
    category: str(row.category) as Category,
    cadence: str(row.cadence) as RecurringTemplate['cadence'],
    nextDueOn: str(row.next_due_on),
  };
}

export function mapAsset(row: Record<string, unknown>): Asset {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    label: str(row.label),
    costCents: num(row.cost_cents),
    inUseOn: str(row.in_use_on),
    photoUri: strOrNull(row.photo_uri),
    serial: strOrNull(row.serial),
    supplier: strOrNull(row.supplier),
    notes: strOrNull(row.notes),
  };
}

export function mapHomeOffice(row: Record<string, unknown>): HomeOffice {
  return {
    businessId: str(row.business_id),
    homeM2: num(row.home_m2),
    officeM2: num(row.office_m2),
    percent: num(row.percent),
    notes: strOrNull(row.notes),
  };
}

export function mapSeal(row: Record<string, unknown>): PeriodSeal {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    periodStart: str(row.period_start),
    periodEnd: str(row.period_end),
    markedSentAt: str(row.marked_sent_at),
    slipCount: num(row.slip_count),
    tripCount: num(row.trip_count),
    totalCents: num(row.total_cents),
  };
}

export function mapChange(row: Record<string, unknown>): ChangeRequest {
  return {
    id: str(row.id),
    businessId: str(row.business_id),
    targetType: str(row.target_type) as ChangeRequest['targetType'],
    targetId: str(row.target_id),
    field: str(row.field),
    oldValue: strOrNull(row.old_value),
    newValue: strOrNull(row.new_value),
    why: str(row.why),
    status: 'applied',
    newBusinessId: strOrNull(row.new_business_id),
    createdAt: str(row.created_at),
  };
}

export function mapCredit(row: Record<string, unknown>): CreditLedgerRow {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    kind: str(row.kind) as CreditLedgerRow['kind'],
    delta: num(row.delta),
    reason: str(row.reason),
    amountZarCents: intOrNull(row.amount_zar_cents),
    credits: intOrNull(row.credits),
    remaining: num(row.remaining),
    expiresAt: strOrNull(row.expires_at),
    createdAt: str(row.created_at),
  };
}

export async function getMeta(db: Db, key: string): Promise<string | null> {
  const row = await db.get<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setMeta(db: Db, key: string, value: string): Promise<void> {
  await db.run(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}
