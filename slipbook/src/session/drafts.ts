import type { Category } from '@/domain/categories';

export type ExpenseDraft = {
  photoUri?: string | null;
  photoUri2?: string | null;
  photoWidth?: number;
  photoHeight?: number;
  poorPhoto?: boolean;
  date: string;
  amount: string;
  vatAmount: string;
  category: Category;
  vendor: string;
  whoWith: string;
  clientJob: string;
  paymentMethod: string;
  notes: string;
  billable: boolean;
  splitPercent: string;
  linkedTripId: string | null;
  source: 'ai' | 'manual';
  extractedDate?: string;
};

export type TripDraft = {
  vehicleId: string;
  date: string;
  fromPlace: string;
  toPlace: string;
  reason: string;
  openKm: string;
  closeKm: string;
  tripKm: string;
  kmMethod: 'odometer' | 'typed';
  linkedExpenseId: string | null;
  notes: string;
  clientJob: string;
  openPhotoUri?: string | null;
  closePhotoUri?: string | null;
  source: 'ai' | 'manual';
};

let expenseDraft: ExpenseDraft | null = null;
let tripDraft: TripDraft | null = null;

export function setExpenseDraft(draft: ExpenseDraft | null) {
  expenseDraft = draft;
}
export function getExpenseDraft() {
  return expenseDraft;
}
export function setTripDraft(draft: TripDraft | null) {
  tripDraft = draft;
}
export function getTripDraft() {
  return tripDraft;
}
