import { PLAN_CAPS, wouldExceedCap, secondPhotoAllowed, type Plan } from '@/domain/caps';
import { isCategory, type Category } from '@/domain/categories';
import { COPY } from '@/domain/copy';
import {
  canCallVision,
  includedRemaining,
  monthKeyFromIso,
  planAiSpend,
  purchasePackExpiresOn,
  PURCHASE_PACK,
  type CreditLot,
} from '@/domain/credits';
import { isDuplicateExpense } from '@/domain/duplicates';
import { extractReceipt, type ExtractedReceipt, type ReceiptImage } from '@/domain/extractReceipt';
import { homeOfficePercent } from '@/domain/homeOffice';
import { dateInRange, isIsoDate, monthRange } from '@/domain/periods';
import { tripReasonError } from '@/domain/reasons';
import type {
  Asset,
  Business,
  ChangeRequest,
  Expense,
  HomeOffice,
  PeriodSeal,
  RecurringTemplate,
  Trip,
  User,
  Vehicle,
} from '@/domain/types';
import { expenseVatFieldsRequired, validateBusinessVat, validateExpenseVat, type VatStatus } from '@/domain/vat';
import {
  mapAsset,
  mapBusiness,
  mapChange,
  mapCredit,
  mapExpense,
  mapHomeOffice,
  mapRecurring,
  mapSeal,
  mapTrip,
  mapUser,
  mapVehicle,
} from '@/db/mappers';
import type { Db } from '@/db/types';
import { createId, nowIso, todayIso } from '@/lib/id';

export type CloudResult = 'skipped' | 'backed_up' | 'pending';

export interface CloudPort {
  backupPhoto(localUri: string, paid: boolean): Promise<CloudResult>;
}

export const localOnlyCloud: CloudPort = {
  async backupPhoto(_uri: string, paid: boolean) {
    if (!paid) return 'skipped';
    return 'pending';
  },
};

export const succeedingCloud: CloudPort = {
  async backupPhoto(_uri: string, paid: boolean) {
    if (!paid) return 'skipped';
    return 'backed_up';
  },
};

export class AppError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export type SaveExpenseInput = {
  businessId: string;
  date: string;
  amountCents: number;
  vatCents?: number | null;
  amountIncludesVat?: boolean;
  category: Category;
  vendor?: string | null;
  whoWith?: string | null;
  clientJob?: string | null;
  paymentMethod?: string | null;
  notes?: string | null;
  billable?: boolean;
  splitBusinessPercent?: number;
  localPhotoUri?: string | null;
  localPhotoUri2?: string | null;
  linkedTripId?: string | null;
  source: 'ai' | 'manual';
  isExample?: boolean;
  allowDuplicate?: boolean;
};

export type SaveTripInput = {
  businessId: string;
  vehicleId: string;
  date: string;
  fromPlace: string;
  toPlace: string;
  reason: string;
  openKm?: number | null;
  closeKm?: number | null;
  tripKm: number;
  linkedExpenseId?: string | null;
  notes?: string | null;
  clientJob?: string | null;
  localOpenPhotoUri?: string | null;
  localClosePhotoUri?: string | null;
  source: 'ai' | 'manual';
};

function toastForCloud(result: CloudResult): string {
  if (result === 'backed_up') return COPY.savedAndBackedUp;
  if (result === 'pending') return COPY.savedBackupPending;
  return COPY.savedOnThisPhone;
}

export class Logbook {
  constructor(
    private db: Db,
    private cloud: CloudPort = localOnlyCloud,
  ) {}

  async getUser(id: string): Promise<User | null> {
    const row = await this.db.get<Record<string, unknown>>('SELECT * FROM users WHERE id = ?', [id]);
    return row ? mapUser(row) : null;
  }

  async signInWithGoogle(profile: { sub: string; email: string; firstName: string }, today = todayIso()): Promise<User> {
    const existing = await this.db.get<Record<string, unknown>>(
      'SELECT * FROM users WHERE google_sub = ?',
      [profile.sub],
    );
    if (existing) return mapUser(existing);
    const user: User = {
      id: createId(),
      googleSub: profile.sub,
      email: profile.email,
      firstName: profile.firstName,
      plan: 'free',
      planRenewsAt: null,
      planCancelledAt: null,
      cloudDeleteAfter: null,
      aiIncludedUsedThisMonth: 0,
      aiMonthKey: monthKeyFromIso(today),
      purchasedCreditsBalance: 0,
      firstExpenseSaved: false,
      createdAt: nowIso(),
    };
    await this.db.run(
      `INSERT INTO users (
        id, google_sub, email, first_name, plan, plan_renews_at, plan_cancelled_at, cloud_delete_after,
        ai_included_used_this_month, ai_month_key, purchased_credits_balance, first_expense_saved, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        user.googleSub,
        user.email,
        user.firstName,
        user.plan,
        user.planRenewsAt,
        user.planCancelledAt,
        user.cloudDeleteAfter,
        user.aiIncludedUsedThisMonth,
        user.aiMonthKey,
        user.purchasedCreditsBalance,
        0,
        user.createdAt,
      ],
    );
    return user;
  }

  async listBusinesses(userId: string, includeArchived = false): Promise<Business[]> {
    const sql = includeArchived
      ? 'SELECT * FROM businesses WHERE user_id = ? ORDER BY last_used_at DESC, name COLLATE NOCASE'
      : 'SELECT * FROM businesses WHERE user_id = ? AND archived_at IS NULL ORDER BY last_used_at DESC, name COLLATE NOCASE';
    const rows = await this.db.all<Record<string, unknown>>(sql, [userId]);
    return rows.map(mapBusiness);
  }

  async getBusiness(id: string): Promise<Business | null> {
    const row = await this.db.get<Record<string, unknown>>('SELECT * FROM businesses WHERE id = ?', [id]);
    return row ? mapBusiness(row) : null;
  }

  async createBusiness(
    userId: string,
    input: {
      name: string;
      tradingName?: string | null;
      fyEndMonth: number;
      vatStatus: VatStatus;
      vatNumber?: string | null;
      accountantEmail?: string | null;
      notes?: string | null;
    },
  ): Promise<Business> {
    const user = await this.requireUser(userId);
    const active = await this.listBusinesses(userId);
    if (wouldExceedCap(user.plan, 'businesses', active.length)) {
      throw new AppError('paywall_business', COPY.paywallYear);
    }
    if (!input.name.trim()) throw new AppError('validation', 'Business name is required.');
    if (input.fyEndMonth < 1 || input.fyEndMonth > 12) {
      throw new AppError('validation', 'Financial year-end month must be 1–12.');
    }
    const vatErr = validateBusinessVat({ vatStatus: input.vatStatus, vatNumber: input.vatNumber });
    if (vatErr) throw new AppError('validation', vatErr);

    const business: Business = {
      id: createId(),
      userId,
      name: input.name.trim(),
      tradingName: input.tradingName?.trim() || null,
      fyEndMonth: input.fyEndMonth,
      vatStatus: input.vatStatus,
      vatNumber: input.vatNumber?.trim() || null,
      accountantEmail: input.accountantEmail?.trim() || null,
      notes: input.notes?.trim() || null,
      archivedAt: null,
      currency: 'ZAR',
      lastUsedAt: nowIso(),
    };
    await this.db.run(
      `INSERT INTO businesses (
        id, user_id, name, trading_name, fy_end_month, vat_status, vat_number,
        accountant_email, notes, archived_at, currency, last_used_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        business.id,
        business.userId,
        business.name,
        business.tradingName,
        business.fyEndMonth,
        business.vatStatus,
        business.vatNumber,
        business.accountantEmail,
        business.notes,
        business.archivedAt,
        business.currency,
        business.lastUsedAt,
      ],
    );
    await this.ensureExampleRow(business.id);
    return business;
  }

  async archiveBusiness(businessId: string): Promise<void> {
    await this.db.run('UPDATE businesses SET archived_at = ? WHERE id = ?', [nowIso(), businessId]);
  }

  async touchBusiness(businessId: string): Promise<void> {
    await this.db.run('UPDATE businesses SET last_used_at = ? WHERE id = ?', [nowIso(), businessId]);
  }

  async createVehicle(
    userId: string,
    input: {
      businessId: string;
      registration: string;
      nickname?: string | null;
      make?: string | null;
      model?: string | null;
      year?: number | null;
      colour?: string | null;
      notes?: string | null;
      openingOdometerFy?: number | null;
      currentOdometer?: number | null;
    },
  ): Promise<Vehicle> {
    const user = await this.requireUser(userId);
    const count = await this.countVehiclesForUser(userId);
    if (wouldExceedCap(user.plan, 'vehicles', count)) {
      throw new AppError('paywall_vehicle', COPY.paywallYear);
    }
    if (!input.registration.trim()) throw new AppError('validation', 'Registration is required.');
    const vehicle: Vehicle = {
      id: createId(),
      businessId: input.businessId,
      registration: input.registration.trim().toUpperCase(),
      nickname: input.nickname?.trim() || null,
      make: input.make?.trim() || null,
      model: input.model?.trim() || null,
      year: input.year ?? null,
      colour: input.colour?.trim() || null,
      notes: input.notes?.trim() || null,
      openingOdometerFy: input.openingOdometerFy ?? null,
      closingOdometerFy: null,
      currentOdometer: input.currentOdometer ?? null,
    };
    await this.db.run(
      `INSERT INTO vehicles (
        id, business_id, registration, nickname, make, model, year, colour, notes,
        opening_odometer_fy, closing_odometer_fy, current_odometer
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        vehicle.id,
        vehicle.businessId,
        vehicle.registration,
        vehicle.nickname,
        vehicle.make,
        vehicle.model,
        vehicle.year,
        vehicle.colour,
        vehicle.notes,
        vehicle.openingOdometerFy,
        vehicle.closingOdometerFy,
        vehicle.currentOdometer,
      ],
    );
    return vehicle;
  }

  async listVehicles(businessId: string): Promise<Vehicle[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM vehicles WHERE business_id = ? ORDER BY nickname, registration',
      [businessId],
    );
    return rows.map(mapVehicle);
  }

  async listVehiclesForUser(userId: string): Promise<Vehicle[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      `SELECT v.* FROM vehicles v
       JOIN businesses b ON b.id = v.business_id
       WHERE b.user_id = ?`,
      [userId],
    );
    return rows.map(mapVehicle);
  }

  async countVehiclesForUser(userId: string): Promise<number> {
    const row = await this.db.get<{ c: number }>(
      `SELECT COUNT(*) as c FROM vehicles v
       JOIN businesses b ON b.id = v.business_id
       WHERE b.user_id = ?`,
      [userId],
    );
    return Number(row?.c ?? 0);
  }

  async getVehicle(id: string): Promise<Vehicle | null> {
    const row = await this.db.get<Record<string, unknown>>('SELECT * FROM vehicles WHERE id = ?', [id]);
    return row ? mapVehicle(row) : null;
  }

  async updateVehicleOdometer(
    vehicleId: string,
    patch: { openingOdometerFy?: number | null; closingOdometerFy?: number | null; currentOdometer?: number | null },
  ): Promise<void> {
    const current = await this.getVehicle(vehicleId);
    if (!current) throw new AppError('not_found', 'Vehicle not found.');
    await this.db.run(
      `UPDATE vehicles SET opening_odometer_fy = ?, closing_odometer_fy = ?, current_odometer = ?
       WHERE id = ?`,
      [
        patch.openingOdometerFy ?? current.openingOdometerFy,
        patch.closingOdometerFy ?? current.closingOdometerFy,
        patch.currentOdometer ?? current.currentOdometer,
        vehicleId,
      ],
    );
  }

  async findSealForDate(businessId: string, date: string): Promise<PeriodSeal | null> {
    const row = await this.db.get<Record<string, unknown>>(
      `SELECT * FROM period_seals
       WHERE business_id = ? AND period_start <= ? AND period_end >= ?`,
      [businessId, date, date],
    );
    return row ? mapSeal(row) : null;
  }

  sealedMessage(seal: PeriodSeal): string {
    return COPY.sealed(monthLabelSafe(seal.periodStart), formatSent(seal.markedSentAt));
  }

  async saveExpense(
    userId: string,
    input: SaveExpenseInput,
  ): Promise<{ expense: Expense; toast: string; warnings: string[] }> {
    const user = await this.requireUser(userId);
    const business = await this.requireBusiness(input.businessId);
    const warnings: string[] = [];

    if (!input.date || !isIsoDate(input.date)) {
      throw new AppError('validation', 'Use a date like 2026-09-21.');
    }
    if (!input.amountCents && input.amountCents !== 0) throw new AppError('validation', 'Amount is required.');
    if (!input.isExample && input.amountCents <= 0) throw new AppError('validation', 'Amount is required.');
    if (!input.category) throw new AppError('validation', 'Category is required.');

    if (input.category === 'client_entertainment' && !input.whoWith?.trim()) {
      throw new AppError('validation', 'Say who you were with.');
    }

    const vatCents = expenseVatFieldsRequired(business.vatStatus) ? (input.vatCents ?? null) : null;
    const vatErr = validateExpenseVat({
      vatStatus: business.vatStatus,
      amountCents: input.amountCents,
      vatCents,
    });
    if (vatErr) throw new AppError('validation', vatErr);

    if (input.localPhotoUri2 && !secondPhotoAllowed(user.plan)) {
      throw new AppError('paywall_photo', COPY.paywallYear);
    }

    const seal = await this.findSealForDate(input.businessId, input.date);
    if (seal) throw new AppError('sealed', this.sealedMessage(seal));

    const existing = await this.listExpenses(input.businessId);
    if (
      isDuplicateExpense({
        date: input.date,
        amountCents: input.amountCents,
        vendor: input.vendor,
        existing: existing.map((e) => ({
          id: e.id,
          date: e.date,
          amountCents: e.amountCents,
          vendor: e.vendor,
        })),
      })
    ) {
      if (!input.allowDuplicate) {
        throw new AppError('duplicate', COPY.duplicate);
      }
      warnings.push(COPY.duplicate);
    }

    const evidenceStatus: Expense['evidenceStatus'] = input.localPhotoUri ? 'has_proof' : 'outstanding';
    const expense: Expense = {
      id: createId(),
      businessId: input.businessId,
      date: input.date,
      amountCents: input.amountCents,
      vatCents,
      amountIncludesVat: input.amountIncludesVat ?? true,
      category: input.category,
      vendor: input.vendor?.trim() || null,
      whoWith: input.whoWith?.trim() || null,
      clientJob: input.clientJob?.trim() || null,
      paymentMethod: input.paymentMethod?.trim() || null,
      notes: input.notes?.trim() || null,
      billable: Boolean(input.billable),
      splitBusinessPercent: input.splitBusinessPercent ?? 100,
      evidenceStatus,
      linkedTripId: input.linkedTripId ?? null,
      sealedPeriodId: null,
      source: input.source,
      localPhotoUri: input.localPhotoUri ?? null,
      localPhotoUri2: input.localPhotoUri2 ?? null,
      cloudPhotoKey: null,
      cloudPhotoKey2: null,
      isExample: Boolean(input.isExample),
      posted: true,
      createdAt: nowIso(),
    };

    await this.db.run(
      `INSERT INTO expenses (
        id, business_id, date, amount_cents, vat_cents, amount_includes_vat, category, vendor,
        who_with, client_job, payment_method, notes, billable, split_business_percent,
        evidence_status, linked_trip_id, sealed_period_id, source, local_photo_uri, local_photo_uri_2,
        cloud_photo_key, cloud_photo_key_2, is_example, posted, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expense.id,
        expense.businessId,
        expense.date,
        expense.amountCents,
        expense.vatCents,
        expense.amountIncludesVat ? 1 : 0,
        expense.category,
        expense.vendor,
        expense.whoWith,
        expense.clientJob,
        expense.paymentMethod,
        expense.notes,
        expense.billable ? 1 : 0,
        expense.splitBusinessPercent,
        expense.evidenceStatus,
        expense.linkedTripId,
        expense.sealedPeriodId,
        expense.source,
        expense.localPhotoUri,
        expense.localPhotoUri2,
        expense.cloudPhotoKey,
        expense.cloudPhotoKey2,
        expense.isExample ? 1 : 0,
        1,
        expense.createdAt,
      ],
    );

    if (!expense.isExample) {
      await this.db.run('UPDATE users SET first_expense_saved = 1 WHERE id = ?', [userId]);
    }

    let cloud: CloudResult = 'skipped';
    if (expense.localPhotoUri) {
      cloud = await this.cloud.backupPhoto(expense.localPhotoUri, user.plan === 'paid');
      if (cloud === 'backed_up') {
        const key = `cloud:${expense.id}:1`;
        expense.cloudPhotoKey = key;
        await this.db.run('UPDATE expenses SET cloud_photo_key = ? WHERE id = ?', [key, expense.id]);
      }
    }
    if (expense.localPhotoUri2) {
      const second = await this.cloud.backupPhoto(expense.localPhotoUri2, user.plan === 'paid');
      if (second === 'backed_up') {
        const key = `cloud:${expense.id}:2`;
        expense.cloudPhotoKey2 = key;
        await this.db.run('UPDATE expenses SET cloud_photo_key_2 = ? WHERE id = ?', [key, expense.id]);
      } else if (second === 'pending') {
        cloud = 'pending';
      }
    }

    if (input.linkedTripId) {
      await this.db.run('UPDATE trips SET linked_expense_id = ? WHERE id = ?', [expense.id, input.linkedTripId]);
    }

    return { expense, toast: toastForCloud(cloud), warnings };
  }

  async saveTrip(userId: string, input: SaveTripInput): Promise<{ trip: Trip; toast: string }> {
    const user = await this.requireUser(userId);
    if (!input.date || !isIsoDate(input.date)) {
      throw new AppError('validation', 'Use a date like 2026-09-21.');
    }
    if (!input.fromPlace.trim() || !input.toPlace.trim()) {
      throw new AppError('validation', 'From and to are required.');
    }
    const reasonErr = tripReasonError(input.reason);
    if (reasonErr) throw new AppError('validation', reasonErr);
    if (!input.tripKm || input.tripKm <= 0) throw new AppError('validation', 'Trip km is required.');

    const seal = await this.findSealForDate(input.businessId, input.date);
    if (seal) throw new AppError('sealed', this.sealedMessage(seal));

    const trip: Trip = {
      id: createId(),
      businessId: input.businessId,
      vehicleId: input.vehicleId,
      date: input.date,
      fromPlace: input.fromPlace.trim(),
      toPlace: input.toPlace.trim(),
      reason: input.reason.trim(),
      openKm: input.openKm ?? null,
      closeKm: input.closeKm ?? null,
      tripKm: input.tripKm,
      linkedExpenseId: input.linkedExpenseId ?? null,
      notes: input.notes?.trim() || null,
      clientJob: input.clientJob?.trim() || null,
      localOpenPhotoUri: input.localOpenPhotoUri ?? null,
      localClosePhotoUri: input.localClosePhotoUri ?? null,
      cloudOpenPhotoKey: null,
      cloudClosePhotoKey: null,
      sealedPeriodId: null,
      source: input.source,
      createdAt: nowIso(),
    };

    await this.db.run(
      `INSERT INTO trips (
        id, business_id, vehicle_id, date, from_place, to_place, reason, open_km, close_km, trip_km,
        linked_expense_id, notes, client_job, local_open_photo_uri, local_close_photo_uri,
        cloud_open_photo_key, cloud_close_photo_key, sealed_period_id, source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trip.id,
        trip.businessId,
        trip.vehicleId,
        trip.date,
        trip.fromPlace,
        trip.toPlace,
        trip.reason,
        trip.openKm,
        trip.closeKm,
        trip.tripKm,
        trip.linkedExpenseId,
        trip.notes,
        trip.clientJob,
        trip.localOpenPhotoUri,
        trip.localClosePhotoUri,
        trip.cloudOpenPhotoKey,
        trip.cloudClosePhotoKey,
        trip.sealedPeriodId,
        trip.source,
        trip.createdAt,
      ],
    );

    if (trip.closeKm != null) {
      await this.db.run('UPDATE vehicles SET current_odometer = ? WHERE id = ?', [trip.closeKm, trip.vehicleId]);
    } else if (trip.openKm != null) {
      await this.db.run('UPDATE vehicles SET current_odometer = ? WHERE id = ?', [trip.openKm + trip.tripKm, trip.vehicleId]);
    }

    let cloud: CloudResult = 'skipped';
    for (const uri of [trip.localOpenPhotoUri, trip.localClosePhotoUri]) {
      if (!uri) continue;
      const result = await this.cloud.backupPhoto(uri, user.plan === 'paid');
      if (result === 'pending') cloud = 'pending';
      if (result === 'backed_up' && cloud !== 'pending') cloud = 'backed_up';
    }
    return { trip, toast: toastForCloud(cloud) };
  }

  async listExpenses(businessId: string): Promise<Expense[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM expenses WHERE business_id = ? ORDER BY date DESC, created_at DESC',
      [businessId],
    );
    return rows.map(mapExpense);
  }

  async listTrips(businessId: string): Promise<Trip[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM trips WHERE business_id = ? ORDER BY date DESC, created_at DESC',
      [businessId],
    );
    return rows.map(mapTrip);
  }

  async getExpense(id: string): Promise<Expense | null> {
    const row = await this.db.get<Record<string, unknown>>('SELECT * FROM expenses WHERE id = ?', [id]);
    return row ? mapExpense(row) : null;
  }

  async getTrip(id: string): Promise<Trip | null> {
    const row = await this.db.get<Record<string, unknown>>('SELECT * FROM trips WHERE id = ?', [id]);
    return row ? mapTrip(row) : null;
  }

  async deleteExample(expenseId: string): Promise<void> {
    const expense = await this.getExpense(expenseId);
    if (!expense?.isExample) throw new AppError('validation', 'Only the example row can be removed this way.');
    await this.db.run('DELETE FROM expenses WHERE id = ?', [expenseId]);
  }

  async attachProof(expenseId: string, localPhotoUri: string, userId: string): Promise<Expense> {
    const expense = await this.getExpense(expenseId);
    if (!expense) throw new AppError('not_found', 'Expense not found.');
    const user = await this.requireUser(userId);
    const cloud = await this.cloud.backupPhoto(localPhotoUri, user.plan === 'paid');
    const cloudKey = cloud === 'backed_up' ? `cloud:${expenseId}:1` : null;
    await this.db.run(
      `UPDATE expenses SET local_photo_uri = ?, evidence_status = 'has_proof', cloud_photo_key = ? WHERE id = ?`,
      [localPhotoUri, cloudKey, expenseId],
    );
    return (await this.getExpense(expenseId))!;
  }

  async applyChangeRequest(input: {
    businessId: string;
    targetType: ChangeRequest['targetType'];
    targetId: string;
    field: string;
    oldValue: string | null;
    newValue: string | null;
    why: string;
    newBusinessId?: string | null;
  }): Promise<ChangeRequest> {
    if (!input.why.trim()) throw new AppError('validation', 'Say why this change is needed.');
    const expenseTarget = input.targetType === 'move_business' ? await this.getExpense(input.targetId) : null;
    const tripTarget =
      input.targetType === 'move_business' && !expenseTarget ? await this.getTrip(input.targetId) : null;
    if (input.targetType === 'move_business') {
      if (!input.newBusinessId) throw new AppError('validation', 'Choose a business.');
      if (!expenseTarget && !tripTarget) throw new AppError('not_found', 'That row was not found.');
    } else if (input.targetType === 'expense') {
      assertStoredField('expense', input.field, input.newValue);
    } else if (input.targetType === 'trip') {
      assertStoredField('trip', input.field, input.newValue);
    } else {
      throw new AppError('validation', 'That field cannot be changed.');
    }
    const cr: ChangeRequest = {
      id: createId(),
      businessId: input.businessId,
      targetType: input.targetType,
      targetId: input.targetId,
      field: input.field,
      oldValue: input.oldValue,
      newValue: input.newValue,
      why: input.why.trim(),
      status: 'applied',
      newBusinessId: input.newBusinessId ?? null,
      createdAt: nowIso(),
    };
    await this.db.run(
      `INSERT INTO change_requests (
        id, business_id, target_type, target_id, field, old_value, new_value, why, status, new_business_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cr.id,
        cr.businessId,
        cr.targetType,
        cr.targetId,
        cr.field,
        cr.oldValue,
        cr.newValue,
        cr.why,
        cr.status,
        cr.newBusinessId,
        cr.createdAt,
      ],
    );

    try {
      if (input.targetType === 'move_business') {
        const table = expenseTarget ? 'expenses' : 'trips';
        await this.db.run(`UPDATE ${table} SET business_id = ? WHERE id = ?`, [
          input.newBusinessId,
          input.targetId,
        ]);
      } else if (input.targetType === 'expense') {
        await this.applyExpenseField(input.targetId, input.field, input.newValue);
      } else if (input.targetType === 'trip') {
        await this.applyTripField(input.targetId, input.field, input.newValue);
      }
    } catch (error) {
      await this.db.run('DELETE FROM change_requests WHERE id = ?', [cr.id]);
      throw error;
    }
    return cr;
  }

  private async applyExpenseField(id: string, field: string, value: string | null): Promise<void> {
    const allowed: Record<string, string> = {
      date: 'date',
      amount_cents: 'amount_cents',
      vat_cents: 'vat_cents',
      category: 'category',
      vendor: 'vendor',
      who_with: 'who_with',
      client_job: 'client_job',
      payment_method: 'payment_method',
      notes: 'notes',
      billable: 'billable',
      split_business_percent: 'split_business_percent',
      linked_trip_id: 'linked_trip_id',
    };
    const column = allowed[field];
    if (!column) throw new AppError('validation', 'That field cannot be changed.');
    await this.db.run(`UPDATE expenses SET ${column} = ? WHERE id = ?`, [value, id]);
  }

  private async applyTripField(id: string, field: string, value: string | null): Promise<void> {
    const allowed: Record<string, string> = {
      date: 'date',
      from_place: 'from_place',
      to_place: 'to_place',
      reason: 'reason',
      trip_km: 'trip_km',
      open_km: 'open_km',
      close_km: 'close_km',
      notes: 'notes',
      client_job: 'client_job',
      linked_expense_id: 'linked_expense_id',
      vehicle_id: 'vehicle_id',
    };
    const column = allowed[field];
    if (!column) throw new AppError('validation', 'That field cannot be changed.');
    await this.db.run(`UPDATE trips SET ${column} = ? WHERE id = ?`, [value, id]);
  }

  async vendorSuggestions(businessId: string, query: string): Promise<string[]> {
    const rows = await this.db.all<{ vendor: string }>(
      `SELECT DISTINCT vendor FROM expenses
       WHERE business_id = ? AND is_example = 0 AND vendor IS NOT NULL AND vendor LIKE ? ESCAPE '\\'
       ORDER BY vendor LIMIT 8`,
      [businessId, likeContains(query)],
    );
    return rows.map((r) => r.vendor);
  }

  async createRecurring(
    userId: string,
    input: {
      businessId: string;
      payee: string;
      amountCents: number;
      category: Category;
      cadence: RecurringTemplate['cadence'];
      nextDueOn: string;
    },
  ): Promise<RecurringTemplate> {
    const user = await this.requireUser(userId);
    const count = await this.db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM recurring_templates WHERE business_id = ?',
      [input.businessId],
    );
    if (wouldExceedCap(user.plan, 'recurring', Number(count?.c ?? 0))) {
      throw new AppError('paywall_recurring', COPY.paywallYear);
    }
    const row: RecurringTemplate = {
      id: createId(),
      businessId: input.businessId,
      payee: input.payee.trim(),
      amountCents: input.amountCents,
      category: input.category,
      cadence: input.cadence,
      nextDueOn: input.nextDueOn,
    };
    await this.db.run(
      `INSERT INTO recurring_templates (id, business_id, payee, amount_cents, category, cadence, next_due_on)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [row.id, row.businessId, row.payee, row.amountCents, row.category, row.cadence, row.nextDueOn],
    );
    return row;
  }

  async listRecurring(businessId: string): Promise<RecurringTemplate[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM recurring_templates WHERE business_id = ? ORDER BY next_due_on',
      [businessId],
    );
    return rows.map(mapRecurring);
  }

  async dueRecurring(businessId: string, today = todayIso()): Promise<RecurringTemplate[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM recurring_templates WHERE business_id = ? AND next_due_on <= ?',
      [businessId, today],
    );
    return rows.map(mapRecurring);
  }

  async confirmRecurring(userId: string, templateId: string): Promise<Expense> {
    const row = await this.db.get<Record<string, unknown>>(
      'SELECT * FROM recurring_templates WHERE id = ?',
      [templateId],
    );
    if (!row) throw new AppError('not_found', 'Template not found.');
    const template = mapRecurring(row);
    const nextDue = addCadence(template.nextDueOn, template.cadence);
    const claim = await this.db.run(
      'UPDATE recurring_templates SET next_due_on = ? WHERE id = ? AND next_due_on = ?',
      [nextDue, template.id, template.nextDueOn],
    );
    if (claim.changes === 0) throw new AppError('validation', 'Already confirmed.');
    try {
      const saved = await this.saveExpense(userId, {
        businessId: template.businessId,
        date: template.nextDueOn,
        amountCents: template.amountCents,
        category: template.category,
        vendor: template.payee,
        source: 'manual',
      });
      return saved.expense;
    } catch (error) {
      await this.db.run('UPDATE recurring_templates SET next_due_on = ? WHERE id = ?', [
        template.nextDueOn,
        template.id,
      ]);
      throw error;
    }
  }

  async skipRecurring(templateId: string): Promise<void> {
    const row = await this.db.get<Record<string, unknown>>(
      'SELECT * FROM recurring_templates WHERE id = ?',
      [templateId],
    );
    if (!row) throw new AppError('not_found', 'Template not found.');
    await this.advanceRecurring(mapRecurring(row));
  }

  private async advanceRecurring(template: RecurringTemplate): Promise<void> {
    const next = addCadence(template.nextDueOn, template.cadence);
    await this.db.run('UPDATE recurring_templates SET next_due_on = ? WHERE id = ?', [next, template.id]);
  }

  async createAsset(
    userId: string,
    input: {
      businessId: string;
      label: string;
      costCents: number;
      inUseOn: string;
      photoUri?: string | null;
      serial?: string | null;
      supplier?: string | null;
      notes?: string | null;
    },
  ): Promise<Asset> {
    const user = await this.requireUser(userId);
    const count = await this.db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM assets WHERE business_id = ?',
      [input.businessId],
    );
    if (wouldExceedCap(user.plan, 'assets', Number(count?.c ?? 0))) {
      throw new AppError('paywall_asset', COPY.paywallYear);
    }
    const asset: Asset = {
      id: createId(),
      businessId: input.businessId,
      label: input.label.trim(),
      costCents: input.costCents,
      inUseOn: input.inUseOn,
      photoUri: input.photoUri ?? null,
      serial: input.serial?.trim() || null,
      supplier: input.supplier?.trim() || null,
      notes: input.notes?.trim() || null,
    };
    await this.db.run(
      `INSERT INTO assets (id, business_id, label, cost_cents, in_use_on, photo_uri, serial, supplier, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        asset.id,
        asset.businessId,
        asset.label,
        asset.costCents,
        asset.inUseOn,
        asset.photoUri,
        asset.serial,
        asset.supplier,
        asset.notes,
      ],
    );
    return asset;
  }

  async listAssets(businessId: string): Promise<Asset[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM assets WHERE business_id = ? ORDER BY in_use_on DESC',
      [businessId],
    );
    return rows.map(mapAsset);
  }

  async upsertHomeOffice(input: {
    businessId: string;
    homeM2: number;
    officeM2: number;
    notes?: string | null;
  }): Promise<HomeOffice> {
    const percent = homeOfficePercent(input.homeM2, input.officeM2);
    if (percent === null) throw new AppError('validation', 'Office m² must be within the home m².');
    await this.db.run(
      `INSERT INTO home_office (business_id, home_m2, office_m2, percent, notes)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(business_id) DO UPDATE SET home_m2 = excluded.home_m2, office_m2 = excluded.office_m2,
         percent = excluded.percent, notes = excluded.notes`,
      [input.businessId, input.homeM2, input.officeM2, percent, input.notes ?? null],
    );
    return {
      businessId: input.businessId,
      homeM2: input.homeM2,
      officeM2: input.officeM2,
      percent,
      notes: input.notes ?? null,
    };
  }

  async getHomeOffice(businessId: string): Promise<HomeOffice | null> {
    const row = await this.db.get<Record<string, unknown>>(
      'SELECT * FROM home_office WHERE business_id = ?',
      [businessId],
    );
    return row ? mapHomeOffice(row) : null;
  }

  async evidenceQueue(businessId: string): Promise<Expense[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      `SELECT * FROM expenses WHERE business_id = ? AND evidence_status = 'outstanding' AND is_example = 0
       ORDER BY date DESC`,
      [businessId],
    );
    return rows.map(mapExpense);
  }

  async listChangeRequests(businessId: string): Promise<ChangeRequest[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      'SELECT * FROM change_requests WHERE business_id = ? ORDER BY created_at DESC',
      [businessId],
    );
    return rows.map(mapChange);
  }

  async sealPeriod(
    businessId: string,
    range: { start: string; end: string },
    markedSentAt = nowIso(),
  ): Promise<PeriodSeal> {
    if (!isIsoDate(range.start) || !isIsoDate(range.end) || range.start > range.end) {
      throw new AppError('validation', 'Use a date like 2026-09-21.');
    }
    const existing = await this.getSeal(businessId, range);
    if (existing) throw new AppError('validation', 'This period is already sealed.');
    const expenses = (await this.listExpenses(businessId)).filter(
      (e) => !e.isExample && dateInRange(e.date, range),
    );
    const trips = (await this.listTrips(businessId)).filter((t) => dateInRange(t.date, range));
    const seal: PeriodSeal = {
      id: createId(),
      businessId,
      periodStart: range.start,
      periodEnd: range.end,
      markedSentAt,
      slipCount: expenses.length,
      tripCount: trips.length,
      totalCents: expenses.reduce((sum, e) => sum + e.amountCents, 0),
    };
    await this.db.run(
      `INSERT INTO period_seals (
        id, business_id, period_start, period_end, marked_sent_at, slip_count, trip_count, total_cents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seal.id,
        seal.businessId,
        seal.periodStart,
        seal.periodEnd,
        seal.markedSentAt,
        seal.slipCount,
        seal.tripCount,
        seal.totalCents,
      ],
    );
    await this.db.run(
      `UPDATE expenses SET sealed_period_id = ? WHERE business_id = ? AND date >= ? AND date <= ?`,
      [seal.id, businessId, range.start, range.end],
    );
    await this.db.run(
      `UPDATE trips SET sealed_period_id = ? WHERE business_id = ? AND date >= ? AND date <= ?`,
      [seal.id, businessId, range.start, range.end],
    );
    return seal;
  }

  async getSeal(businessId: string, range: { start: string; end: string }): Promise<PeriodSeal | null> {
    const row = await this.db.get<Record<string, unknown>>(
      'SELECT * FROM period_seals WHERE business_id = ? AND period_start = ? AND period_end = ?',
      [businessId, range.start, range.end],
    );
    return row ? mapSeal(row) : null;
  }

  creditState(user: User, lots: CreditLot[], today = todayIso()) {
    const month = monthKeyFromIso(today);
    return {
      plan: user.plan,
      monthKey: user.aiMonthKey === month ? user.aiMonthKey : month,
      includedUsedThisMonth: user.aiMonthKey === month ? user.aiIncludedUsedThisMonth : 0,
      purchasedLots: lots,
    };
  }

  async loadCreditLots(userId: string): Promise<CreditLot[]> {
    const rows = await this.db.all<Record<string, unknown>>(
      `SELECT * FROM credit_ledger WHERE user_id = ? AND kind = 'purchase'`,
      [userId],
    );
    return rows.map(mapCredit).map((row) => ({
      id: row.id,
      kind: row.kind,
      delta: row.delta,
      remaining: row.remaining,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    }));
  }

  async canExtract(userId: string, today = todayIso()): Promise<boolean> {
    const user = await this.requireUser(userId);
    const lots = await this.loadCreditLots(userId);
    return canCallVision(this.creditState(user, lots, today), today);
  }

  async extractIfAllowed(
    userId: string,
    image: ReceiptImage,
    today = todayIso(),
  ): Promise<{ extracted: ExtractedReceipt | null; charged: boolean; remaining: number }> {
    const user = await this.requireUser(userId);
    const lots = await this.loadCreditLots(userId);
    const state = this.creditState(user, lots, today);
    const remainingBefore = includedRemaining(state, monthKeyFromIso(today)) + lots
      .filter((l) => l.remaining > 0 && (!l.expiresAt || l.expiresAt >= today))
      .reduce((s, l) => s + l.remaining, 0);
    if (!canCallVision(state, today)) {
      return { extracted: null, charged: false, remaining: remainingBefore };
    }
    try {
      const extracted = await extractReceipt(image);
      await this.recordAiSpend(user, lots, today);
      return { extracted, charged: true, remaining: remainingBefore - 1 };
    } catch {
      return { extracted: null, charged: false, remaining: remainingBefore };
    }
  }

  private async recordAiSpend(user: User, lots: CreditLot[], today: string): Promise<void> {
    const state = this.creditState(user, lots, today);
    const plan = planAiSpend(state, today);
    if (!plan.ok) return;
    const month = monthKeyFromIso(today);
    if (plan.from === 'included') {
      const used = user.aiMonthKey === month ? user.aiIncludedUsedThisMonth + 1 : 1;
      await this.db.run(
        'UPDATE users SET ai_included_used_this_month = ?, ai_month_key = ? WHERE id = ?',
        [used, month, user.id],
      );
    } else if (plan.lotId) {
      const lot = lots.find((l) => l.id === plan.lotId);
      if (!lot) return;
      await this.db.run('UPDATE credit_ledger SET remaining = remaining - 1 WHERE id = ?', [lot.id]);
      await this.db.run(
        'UPDATE users SET purchased_credits_balance = purchased_credits_balance - 1 WHERE id = ?',
        [user.id],
      );
    }
    await this.db.run(
      `INSERT INTO credit_ledger (id, user_id, kind, delta, reason, remaining, created_at)
       VALUES (?, ?, 'spend', -1, 'ai_read', 0, ?)`,
      [createId(), user.id, nowIso()],
    );
  }

  async buyCreditPack(userId: string, today = todayIso()): Promise<void> {
    const expiresAt = purchasePackExpiresOn(today);
    await this.db.run(
      `INSERT INTO credit_ledger (
        id, user_id, kind, delta, reason, amount_zar_cents, credits, remaining, expires_at, created_at
      ) VALUES (?, ?, 'purchase', ?, 'pack_r50', ?, ?, ?, ?, ?)`,
      [
        createId(),
        userId,
        PURCHASE_PACK.credits,
        PURCHASE_PACK.amountZarCents,
        PURCHASE_PACK.credits,
        PURCHASE_PACK.credits,
        expiresAt,
        nowIso(),
      ],
    );
    await this.db.run(
      'UPDATE users SET purchased_credits_balance = purchased_credits_balance + ? WHERE id = ?',
      [PURCHASE_PACK.credits, userId],
    );
  }

  async setPaid(userId: string, kind: 'month' | 'year', today = todayIso()): Promise<void> {
    const renew = new Date(`${today}T00:00:00`);
    if (kind === 'year') renew.setFullYear(renew.getFullYear() + 1);
    else renew.setMonth(renew.getMonth() + 1);
    await this.db.run(
      `UPDATE users SET plan = 'paid', plan_renews_at = ?, plan_cancelled_at = NULL, cloud_delete_after = NULL
       WHERE id = ?`,
      [renew.toISOString(), userId],
    );
  }

  async cancelPaid(userId: string, packDownloaded: boolean, today = todayIso()): Promise<void> {
    if (!packDownloaded) {
      throw new AppError('cancel_pack_required', 'Download a full pack before cancelling paid.');
    }
    const deleteAfter = new Date(`${today}T00:00:00`);
    deleteAfter.setDate(deleteAfter.getDate() + 30);
    await this.db.run(
      `UPDATE users SET plan = 'free', plan_cancelled_at = ?, cloud_delete_after = ? WHERE id = ?`,
      [nowIso(), deleteAfter.toISOString().slice(0, 10), userId],
    );
  }

  async applyCloudDeletionIfDue(userId: string, today = todayIso()): Promise<void> {
    const user = await this.requireUser(userId);
    if (!user.cloudDeleteAfter || user.cloudDeleteAfter > today) return;
    await this.db.run(
      `UPDATE expenses SET cloud_photo_key = NULL, cloud_photo_key_2 = NULL
       WHERE business_id IN (SELECT id FROM businesses WHERE user_id = ?)`,
      [userId],
    );
    await this.db.run(
      `UPDATE trips SET cloud_open_photo_key = NULL, cloud_close_photo_key = NULL
       WHERE business_id IN (SELECT id FROM businesses WHERE user_id = ?)`,
      [userId],
    );
  }

  async monthHealth(
    businessId: string,
    userId: string,
    range?: { start: string; end: string },
  ): Promise<string[]> {
    const lines: string[] = [];
    const outstanding = (await this.evidenceQueue(businessId)).filter((expense) =>
      range ? dateInRange(expense.date, range) : true,
    );
    if (outstanding.length) lines.push('Missing photos');
    const vehicles = await this.listVehicles(businessId);
    for (const vehicle of vehicles) {
      if (vehicle.openingOdometerFy == null) {
        const label = vehicle.nickname?.trim() || vehicle.registration;
        lines.push(`${label}: no opening km`);
      }
    }
    const home = await this.getHomeOffice(businessId);
    if (!home) lines.push('home office m² not set');
    return lines;
  }

  async search(businessId: string, query: string): Promise<{ expenses: Expense[]; trips: Trip[] }> {
    const q = likeContains(query.trim());
    const expenses = (
      await this.db.all<Record<string, unknown>>(
        `SELECT * FROM expenses WHERE business_id = ? AND is_example = 0 AND (
          IFNULL(vendor,'') LIKE ? ESCAPE '\\' OR IFNULL(notes,'') LIKE ? ESCAPE '\\'
          OR category LIKE ? ESCAPE '\\' OR IFNULL(client_job,'') LIKE ? ESCAPE '\\'
        ) ORDER BY date DESC`,
        [businessId, q, q, q, q],
      )
    ).map(mapExpense);
    const trips = (
      await this.db.all<Record<string, unknown>>(
        `SELECT * FROM trips WHERE business_id = ? AND (
          from_place LIKE ? ESCAPE '\\' OR to_place LIKE ? ESCAPE '\\'
          OR reason LIKE ? ESCAPE '\\' OR IFNULL(client_job,'') LIKE ? ESCAPE '\\'
        ) ORDER BY date DESC`,
        [businessId, q, q, q, q],
      )
    ).map(mapTrip);
    return { expenses, trips };
  }

  private async ensureExampleRow(businessId: string): Promise<void> {
    const existing = await this.db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM expenses WHERE business_id = ? AND is_example = 1',
      [businessId],
    );
    if (Number(existing?.c ?? 0) > 0) return;
    await this.saveExpense('skip', {
      businessId,
      date: todayIso(),
      amountCents: 0,
      category: 'other',
      vendor: COPY.exampleRow,
      source: 'manual',
      isExample: true,
    } as SaveExpenseInput).catch(async () => {
      // saveExpense requires a user except for example seeding; insert directly
    });
    const has = await this.db.get<{ c: number }>(
      'SELECT COUNT(*) as c FROM expenses WHERE business_id = ? AND is_example = 1',
      [businessId],
    );
    if (Number(has?.c ?? 0) > 0) return;
    await this.db.run(
      `INSERT INTO expenses (
        id, business_id, date, amount_cents, vat_cents, amount_includes_vat, category, vendor,
        who_with, client_job, payment_method, notes, billable, split_business_percent,
        evidence_status, linked_trip_id, sealed_period_id, source, local_photo_uri, local_photo_uri_2,
        cloud_photo_key, cloud_photo_key_2, is_example, posted, created_at
      ) VALUES (?, ?, ?, 0, NULL, 1, 'other', ?, NULL, NULL, NULL, NULL, 0, 100, 'outstanding', NULL, NULL, 'manual',
        NULL, NULL, NULL, NULL, 1, 1, ?)`,
      [createId(), businessId, todayIso(), COPY.exampleRow, nowIso()],
    );
  }

  private async requireUser(id: string): Promise<User> {
    if (id === 'skip') {
      return {
        id: 'skip',
        googleSub: '',
        email: '',
        firstName: '',
        plan: 'free',
        planRenewsAt: null,
        planCancelledAt: null,
        cloudDeleteAfter: null,
        aiIncludedUsedThisMonth: 0,
        aiMonthKey: monthKeyFromIso(todayIso()),
        purchasedCreditsBalance: 0,
        firstExpenseSaved: false,
        createdAt: nowIso(),
      };
    }
    const user = await this.getUser(id);
    if (!user) throw new AppError('auth', 'Sign in required.');
    return user;
  }

  private async requireBusiness(id: string): Promise<Business> {
    const business = await this.getBusiness(id);
    if (!business) throw new AppError('not_found', 'Business not found.');
    return business;
  }
}

export { PLAN_CAPS };

const EXPENSE_FIELDS = new Set([
  'date',
  'amount_cents',
  'vat_cents',
  'category',
  'vendor',
  'who_with',
  'client_job',
  'payment_method',
  'notes',
  'billable',
  'split_business_percent',
  'linked_trip_id',
]);

const TRIP_FIELDS = new Set([
  'date',
  'from_place',
  'to_place',
  'reason',
  'trip_km',
  'open_km',
  'close_km',
  'notes',
  'client_job',
  'linked_expense_id',
  'vehicle_id',
]);

const WHOLE_NUMBER_FIELDS = new Set([
  'amount_cents',
  'vat_cents',
  'trip_km',
  'open_km',
  'close_km',
  'split_business_percent',
]);

function assertStoredField(kind: 'expense' | 'trip', field: string, value: string | null): void {
  const allowed = kind === 'expense' ? EXPENSE_FIELDS : TRIP_FIELDS;
  if (!allowed.has(field)) throw new AppError('validation', 'That field cannot be changed.');
  if (value == null || value.trim() === '') {
    const required = new Set(['date', 'amount_cents', 'category', 'trip_km', 'from_place', 'to_place', 'reason']);
    if (required.has(field)) throw new AppError('validation', 'That value is required.');
    return;
  }
  if (field === 'date' && !isIsoDate(value)) {
    throw new AppError('validation', 'Use a date like 2026-09-21.');
  }
  if (field === 'category' && !isCategory(value)) {
    throw new AppError('validation', 'Pick an expense from the list.');
  }
  if (field === 'billable' && value !== '0' && value !== '1') {
    throw new AppError('validation', 'Enter 0 or 1.');
  }
  if (WHOLE_NUMBER_FIELDS.has(field) && !/^\d+$/.test(value)) {
    throw new AppError('validation', 'Enter a whole number.');
  }
  if (field === 'split_business_percent') {
    const percent = Number(value);
    if (percent > 100) throw new AppError('validation', 'Enter a whole number.');
  }
}

function likeContains(query: string): string {
  const escaped = query.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
  return `%${escaped}%`;
}

function addCadence(iso: string, cadence: 'monthly' | 'yearly'): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (cadence === 'yearly') date.setFullYear(date.getFullYear() + 1);
  else date.setMonth(date.getMonth() + 1);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function monthLabelSafe(dateIso: string): string {
  const [y, m] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-ZA', { month: 'long', year: 'numeric' });
}

function formatSent(iso: string): string {
  const d = iso.slice(0, 10);
  return d;
}

export function currentMonthRange(today = new Date()) {
  return monthRange(today);
}
