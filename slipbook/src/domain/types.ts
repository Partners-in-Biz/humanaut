import type { Category } from './categories';
import type { Plan } from './caps';
import type { VatStatus } from './vat';

export type User = {
  id: string;
  googleSub: string;
  email: string;
  firstName: string;
  plan: Plan;
  planRenewsAt: string | null;
  planCancelledAt: string | null;
  cloudDeleteAfter: string | null;
  aiIncludedUsedThisMonth: number;
  aiMonthKey: string;
  purchasedCreditsBalance: number;
  firstExpenseSaved: boolean;
  createdAt: string;
};

export type CreditLedgerRow = {
  id: string;
  userId: string;
  kind: 'included_grant' | 'purchase' | 'spend' | 'expiry';
  delta: number;
  reason: string;
  amountZarCents: number | null;
  credits: number | null;
  remaining: number;
  expiresAt: string | null;
  createdAt: string;
};

export type Business = {
  id: string;
  userId: string;
  name: string;
  tradingName: string | null;
  fyEndMonth: number;
  vatStatus: VatStatus;
  vatNumber: string | null;
  accountantEmail: string | null;
  notes: string | null;
  archivedAt: string | null;
  currency: 'ZAR';
  lastUsedAt: string | null;
};

export type Vehicle = {
  id: string;
  businessId: string;
  registration: string;
  nickname: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  colour: string | null;
  notes: string | null;
  openingOdometerFy: number | null;
  closingOdometerFy: number | null;
  currentOdometer: number | null;
};

export type Expense = {
  id: string;
  businessId: string;
  date: string;
  amountCents: number;
  vatCents: number | null;
  amountIncludesVat: boolean;
  category: Category;
  vendor: string | null;
  whoWith: string | null;
  clientJob: string | null;
  paymentMethod: string | null;
  notes: string | null;
  billable: boolean;
  splitBusinessPercent: number;
  evidenceStatus: 'has_proof' | 'outstanding';
  linkedTripId: string | null;
  sealedPeriodId: string | null;
  source: 'ai' | 'manual';
  localPhotoUri: string | null;
  localPhotoUri2: string | null;
  cloudPhotoKey: string | null;
  cloudPhotoKey2: string | null;
  isExample: boolean;
  posted: boolean;
  createdAt: string;
};

export type Trip = {
  id: string;
  businessId: string;
  vehicleId: string;
  date: string;
  fromPlace: string;
  toPlace: string;
  reason: string;
  openKm: number | null;
  closeKm: number | null;
  tripKm: number;
  linkedExpenseId: string | null;
  notes: string | null;
  clientJob: string | null;
  localOpenPhotoUri: string | null;
  localClosePhotoUri: string | null;
  cloudOpenPhotoKey: string | null;
  cloudClosePhotoKey: string | null;
  sealedPeriodId: string | null;
  source: 'ai' | 'manual';
  createdAt: string;
};

export type RecurringTemplate = {
  id: string;
  businessId: string;
  payee: string;
  amountCents: number;
  category: Category;
  cadence: 'monthly' | 'yearly';
  nextDueOn: string;
};

export type Asset = {
  id: string;
  businessId: string;
  label: string;
  costCents: number;
  inUseOn: string;
  photoUri: string | null;
  serial: string | null;
  supplier: string | null;
  notes: string | null;
};

export type HomeOffice = {
  businessId: string;
  homeM2: number;
  officeM2: number;
  percent: number;
  notes: string | null;
};

export type PeriodSeal = {
  id: string;
  businessId: string;
  periodStart: string;
  periodEnd: string;
  markedSentAt: string;
  slipCount: number;
  tripCount: number;
  totalCents: number;
};

export type ChangeRequest = {
  id: string;
  businessId: string;
  targetType: 'expense' | 'trip' | 'move_business';
  targetId: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  why: string;
  status: 'applied';
  newBusinessId: string | null;
  createdAt: string;
};
