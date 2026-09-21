import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { COPY } from '@/domain/copy';
import { fyRange, last7Range, monthRange, type DashboardPeriodKind } from '@/domain/periods';
import type {
  Asset,
  Business,
  Expense,
  HomeOffice,
  RecurringTemplate,
  Trip,
  User,
  Vehicle,
} from '@/domain/types';
import { openExpoDb } from '@/db/expo';
import { Logbook, localOnlyCloud } from '@/services/logbook';
import { loadSession, saveSession, clearSession } from '@/session/persist';

export type Toast = { message: string; at: number };
export type MoveOffer = { expenseId: string; until: number } | null;

type Snapshot = {
  user: User;
  business: Business | null;
  businesses: Business[];
  expenses: Expense[];
  trips: Trip[];
  vehicles: Vehicle[];
  assets: Asset[];
  recurring: RecurringTemplate[];
  homeOffice: HomeOffice | null;
  dueRecurring: RecurringTemplate[];
  health: string[];
};

type AppContextValue = {
  ready: boolean;
  authed: boolean;
  locked: boolean;
  additionalInfoOpen: boolean;
  setAdditionalInfoOpen: (open: boolean) => void;
  toast: Toast | null;
  showToast: (message: string) => void;
  moveOffer: MoveOffer;
  setMoveOffer: (offer: MoveOffer) => void;
  snapshot: Snapshot | null;
  book: Logbook | null;
  period: DashboardPeriodKind;
  setPeriod: (p: DashboardPeriodKind) => void;
  customRange: { start: string; end: string } | null;
  setCustomRange: (r: { start: string; end: string } | null) => void;
  rangeFor: () => { start: string; end: string };
  signIn: (profile: {
    sub: string;
    email: string;
    firstName: string;
  }) => Promise<{ businessCount: number } | void>;
  unlock: () => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  selectBusiness: (id: string) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [book, setBook] = useState<Logbook | null>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [additionalInfoOpen, setAdditionalInfoOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [moveOffer, setMoveOffer] = useState<MoveOffer>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [period, setPeriod] = useState<DashboardPeriodKind>('this_month');
  const [customRange, setCustomRange] = useState<{ start: string; end: string } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [businessId, setBusinessId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const db = await openExpoDb();
      const next = new Logbook(db, localOnlyCloud);
      if (!alive) return;
      setBook(next);
      const saved = await loadSession();
      if (saved?.userId) {
        setUserId(saved.userId);
        setBusinessId(saved.businessId);
        setLocked(true);
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!book || !userId) {
      setSnapshot(null);
      return;
    }
    const user = await book.getUser(userId);
    if (!user) {
      setSnapshot(null);
      return;
    }
    await book.applyCloudDeletionIfDue(userId);
    const businesses = await book.listBusinesses(userId);
    const business = businessId
      ? (businesses.find((b) => b.id === businessId) ?? businesses[0] ?? null)
      : businesses[0] ?? null;
    if (business && business.id !== businessId) setBusinessId(business.id);
    if (!business) {
      setSnapshot({
        user,
        business: null,
        businesses,
        expenses: [],
        trips: [],
        vehicles: [],
        assets: [],
        recurring: [],
        homeOffice: null,
        dueRecurring: [],
        health: [],
      });
      return;
    }
    const [expenses, trips, vehicles, assets, recurring, homeOffice, dueRecurring, health] =
      await Promise.all([
        book.listExpenses(business.id),
        book.listTrips(business.id),
        book.listVehicles(business.id),
        book.listAssets(business.id),
        book.listRecurring(business.id),
        book.getHomeOffice(business.id),
        book.dueRecurring(business.id),
        book.monthHealth(business.id, user.id),
      ]);
    setSnapshot({
      user,
      business,
      businesses,
      expenses,
      trips,
      vehicles,
      assets,
      recurring,
      homeOffice,
      dueRecurring,
      health,
    });
  }, [book, userId, businessId]);

  useEffect(() => {
    if (ready && book) void refresh();
  }, [ready, book, refresh]);

  const showToast = useCallback((message: string) => {
    setToast({ message, at: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const signIn = useCallback(
    async (profile: { sub: string; email: string; firstName: string }) => {
      if (!book) return;
      const user = await book.signInWithGoogle(profile);
      setUserId(user.id);
      const businesses = await book.listBusinesses(user.id);
      const first = businesses[0] ?? null;
      setBusinessId(first?.id ?? null);
      await saveSession({ userId: user.id, businessId: first?.id ?? null });
      setLocked(false);
      if (!first) {
        setSnapshot({
          user,
          business: null,
          businesses,
          expenses: [],
          trips: [],
          vehicles: [],
          assets: [],
          recurring: [],
          homeOffice: null,
          dueRecurring: [],
          health: [],
        });
      } else {
        const [expenses, trips, vehicles, assets, recurring, homeOffice, dueRecurring, health] =
          await Promise.all([
            book.listExpenses(first.id),
            book.listTrips(first.id),
            book.listVehicles(first.id),
            book.listAssets(first.id),
            book.listRecurring(first.id),
            book.getHomeOffice(first.id),
            book.dueRecurring(first.id),
            book.monthHealth(first.id, user.id),
          ]);
        setSnapshot({
          user,
          business: first,
          businesses,
          expenses,
          trips,
          vehicles,
          assets,
          recurring,
          homeOffice,
          dueRecurring,
          health,
        });
      }
      return { businessCount: businesses.length };
    },
    [book],
  );

  const selectBusiness = useCallback(
    async (id: string) => {
      if (!book || !userId) return;
      await book.touchBusiness(id);
      setBusinessId(id);
      await saveSession({ userId, businessId: id });
    },
    [book, userId],
  );

  const signOut = useCallback(async () => {
    await clearSession();
    setUserId(null);
    setBusinessId(null);
    setSnapshot(null);
    setLocked(false);
  }, []);

  const rangeFor = useCallback(() => {
    const today = new Date();
    if (period === 'last_7') return last7Range(today);
    if (period === 'this_month') return monthRange(today);
    if (period === 'custom' && customRange) return customRange;
    const fyEnd = snapshot?.business?.fyEndMonth ?? 2;
    return fyRange(today, fyEnd);
  }, [period, customRange, snapshot?.business?.fyEndMonth]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      authed: Boolean(userId),
      locked,
      additionalInfoOpen,
      setAdditionalInfoOpen,
      toast,
      showToast,
      moveOffer,
      setMoveOffer,
      snapshot,
      book,
      period,
      setPeriod,
      customRange,
      setCustomRange,
      rangeFor,
      signIn,
      unlock: () => setLocked(false),
      signOut,
      refresh,
      selectBusiness,
    }),
    [
      ready,
      userId,
      locked,
      additionalInfoOpen,
      toast,
      showToast,
      moveOffer,
      snapshot,
      book,
      period,
      customRange,
      rangeFor,
      signIn,
      signOut,
      refresh,
      selectBusiness,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp outside provider');
  return ctx;
}

export function offerMove(set: (v: MoveOffer) => void, expenseId: string) {
  set({ expenseId, until: Date.now() + 3 * 60 * 1000 });
}

export { COPY, Platform };
