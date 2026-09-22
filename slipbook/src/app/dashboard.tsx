import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { CATEGORY_LABELS } from '@/domain/categories';
import { formatZarFromCents } from '@/domain/money';
import { dateInRange, isIsoDate } from '@/domain/periods';
import { vehicleListLabel } from '@/domain/vehicles';
import {
  GhostButton,
  LedgerRow,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatStrip,
  Tabs,
  Title,
} from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';
import { AppError } from '@/services/logbook';

const PERIODS = [
  { id: 'last_7' as const, label: 'Last 7 days' },
  { id: 'this_month' as const, label: 'This month' },
  { id: 'this_fy' as const, label: 'This financial year' },
  { id: 'custom' as const, label: 'Custom' },
];

export default function DashboardScreen() {
  const {
    snapshot,
    book,
    period,
    setPeriod,
    customRange,
    setCustomRange,
    rangeFor,
    refresh,
    showToast,
    moveOffer,
    setMoveOffer,
  } = useApp();
  const [query, setQuery] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [customStart, setCustomStart] = useState(customRange?.start ?? '');
  const [customEnd, setCustomEnd] = useState(customRange?.end ?? '');
  const [customError, setCustomError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const range = rangeFor();
  const expenses = snapshot?.expenses.filter((e) => (e.isExample ? true : dateInRange(e.date, range))) ?? [];
  const real = expenses.filter((e) => !e.isExample);
  const trips = snapshot?.trips.filter((t) => dateInRange(t.date, range)) ?? [];
  const spent = real.reduce((s, e) => s + e.amountCents, 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of real) map.set(e.category, (map.get(e.category) ?? 0) + e.amountCents);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [real]);

  const monthly = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of real) {
      const key = e.date.slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + e.amountCents);
    }
    return [...map.entries()].sort();
  }, [real]);

  if (!snapshot?.business || !snapshot.user || !book) return null;

  const filtered = query.trim()
    ? {
        expenses: real.filter((e) =>
          `${e.vendor ?? ''} ${e.notes ?? ''} ${e.category} ${CATEGORY_LABELS[e.category] ?? ''} ${e.clientJob ?? ''}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        ),
        trips: trips.filter((t) =>
          `${t.fromPlace} ${t.toPlace} ${t.reason} ${t.clientJob ?? ''}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        ),
      }
    : { expenses: real, trips };

  const km = trips.reduce((s, t) => s + t.tripKm, 0);
  const outstanding = real.filter((e) => e.evidenceStatus === 'outstanding').length;
  const example = snapshot.expenses.find((e) => e.isExample);
  const otherBusinesses = snapshot.businesses.filter((b) => b.id !== snapshot.business?.id);
  const showMove = moveOffer && Date.now() < moveOffer.until && otherBusinesses.length > 0;

  return (
    <Screen
      businessName={snapshot.business.name}
      footer={
        <>
          <PrimaryButton label={COPY.logExpense} onPress={() => router.push('/capture')} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <GhostButton label={COPY.logTrip} onPress={() => router.push('/confirm-trip')} />
            <GhostButton label={COPY.export} onPress={() => router.push('/export')} />
          </View>
        </>
      }>
      <Title>Logbook</Title>
      <Tabs options={PERIODS} value={period} onChange={(id) => setPeriod(id as typeof period)} />
      {period === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <TextInput
            value={customStart}
            onChangeText={setCustomStart}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.muted}
            style={[lineInput, { flex: 1 }]}
          />
          <TextInput
            value={customEnd}
            onChangeText={setCustomEnd}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.muted}
            style={[lineInput, { flex: 1 }]}
          />
          <Pressable
            onPress={() => {
              if (!isIsoDate(customStart) || !isIsoDate(customEnd) || customStart > customEnd) {
                setCustomError('Use dates like 2026-09-01.');
                return;
              }
              setCustomError(null);
              setCustomRange({ start: customStart, end: customEnd });
            }}
            style={{ paddingBottom: 8 }}>
            <Text style={{ color: colors.action, fontWeight: '600', fontFamily: fonts.sans }}>Apply</Text>
          </Pressable>
        </View>
      ) : null}
      {period === 'custom' && customError ? (
        <Text style={{ color: colors.warning, fontFamily: fonts.sans, fontSize: 14 }}>{customError}</Text>
      ) : null}
      {period === 'custom' && !customRange ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans, fontSize: 14 }}>
          Apply a start and end. Until then, this month is shown.
        </Text>
      ) : null}

      <Text
        style={{
          fontSize: 40,
          lineHeight: 46,
          fontWeight: '700',
          color: colors.ink,
          fontFamily: fonts.sans,
          fontVariant: ['tabular-nums'],
        }}>
        {formatZarFromCents(spent)}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.sans, fontSize: 14, marginTop: -12 }}>Spent</Text>

      <StatStrip
        items={[
          { label: 'Slips', value: String(real.length) },
          { label: 'Business km', value: String(km) },
          { label: 'Evidence', value: String(outstanding), tone: outstanding > 0 ? 'danger' : undefined },
        ]}
      />

      {byCategory.length ? (
        <View style={{ gap: 8 }}>
          <Text style={sectionLabel}>Category</Text>
          {byCategory.slice(0, 6).map(([cat, cents]) => {
            const pct = spent ? Math.round((cents / spent) * 100) : 0;
            return (
              <View key={cat} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.sans }}>
                    {CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]}
                  </Text>
                  <Text style={{ color: colors.ink, fontSize: 14, fontFamily: fonts.sans, fontVariant: ['tabular-nums'] }}>
                    {formatZarFromCents(cents)}
                  </Text>
                </View>
                <View style={{ height: 3, backgroundColor: colors.line, borderRadius: 2 }}>
                  <View style={{ width: `${pct}%`, height: 3, backgroundColor: colors.navy, borderRadius: 2 }} />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {monthly.length ? (
        <View style={{ gap: 4 }}>
          <Text style={sectionLabel}>This financial year</Text>
          {monthly.map(([month, cents]) => (
            <View key={month} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.muted, fontFamily: fonts.sans, fontSize: 14 }}>{month}</Text>
              <Text style={{ color: colors.ink, fontFamily: fonts.sans, fontSize: 14, fontVariant: ['tabular-nums'] }}>
                {formatZarFromCents(cents)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {snapshot.health.length ? (
        <View style={{ backgroundColor: colors.tint, borderRadius: 12, padding: 12, gap: 6 }}>
          {snapshot.health.map((line) => (
            <Text key={line} style={{ color: colors.warning, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 }}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}

      {snapshot.dueRecurring.map((item) => (
        <View key={item.id} style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
          <Text style={{ fontSize: 16, color: colors.ink, fontFamily: fonts.sans }}>
            {item.payee} {formatZarFromCents(item.amountCents)} due today
          </Text>
          <PrimaryButton
            label={COPY.confirm}
            disabled={confirmingId === item.id}
            onPress={async () => {
              if (confirmingId) return;
              setConfirmingId(item.id);
              try {
                await book.confirmRecurring(snapshot.user.id, item.id);
                await refresh();
                showToast(COPY.savedOnThisPhone);
              } catch (e) {
                if (e instanceof AppError && (e.code === 'sealed' || e.code === 'validation')) showToast(e.message);
              } finally {
                setConfirmingId(null);
              }
            }}
          />
          <SecondaryButton
            label={COPY.skipThisMonth}
            onPress={async () => {
              await book.skipRecurring(item.id);
              await refresh();
            }}
          />
        </View>
      ))}

      {showMove && moveOffer ? (
        <View style={{ gap: 8 }}>
          {otherBusinesses.map((biz) => (
            <SecondaryButton
              key={biz.id}
              label={`Move to ${biz.name}`}
              onPress={async () => {
                await book.applyChangeRequest({
                  businessId: snapshot.business!.id,
                  targetType: 'move_business',
                  targetId: moveOffer.expenseId,
                  field: 'business_id',
                  oldValue: snapshot.business!.id,
                  newValue: biz.id,
                  why: 'Logged in the wrong book',
                  newBusinessId: biz.id,
                });
                setMoveOffer(null);
                await refresh();
                showToast(`Moved to ${biz.name}`);
              }}
            />
          ))}
        </View>
      ) : null}

      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setSearchFocus(true)}
        onBlur={() => setSearchFocus(false)}
        placeholder="Search"
        placeholderTextColor={colors.muted}
        style={[lineInput, searchFocus && { backgroundColor: colors.tint }]}
      />

      {example ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
          <Text style={{ fontWeight: '600', fontFamily: fonts.sans, color: colors.ink }}>{COPY.exampleRow}</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>{COPY.logNextSlip}</Text>
          <SecondaryButton
            label="Delete"
            onPress={async () => {
              await book.deleteExample(example.id);
              await refresh();
            }}
          />
        </View>
      ) : real.length === 0 ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>{COPY.logNextSlip}</Text>
      ) : null}

      {filtered.expenses.map((e) => (
        <LedgerRow
          key={e.id}
          kicker={e.date}
          title={e.vendor || CATEGORY_LABELS[e.category]}
          amount={formatZarFromCents(e.amountCents)}
          meta={`${CATEGORY_LABELS[e.category]}${e.evidenceStatus === 'outstanding' ? ' · no photo' : ''}`}
          onPress={() => router.push(`/expense/${e.id}`)}
        />
      ))}
      {filtered.trips.map((t) => {
        const vehicle = snapshot.vehicles.find((v) => v.id === t.vehicleId);
        return (
          <LedgerRow
            key={t.id}
            kicker={t.date}
            title={`${t.fromPlace} to ${t.toPlace}`}
            amount={`${t.tripKm} km`}
            meta={`${vehicle ? vehicleListLabel(vehicle) : ''} · ${t.reason}`}
            onPress={() => router.push(`/trip/${t.id}`)}
          />
        );
      })}

      <GhostButton label="Evidence outstanding" onPress={() => router.push('/evidence')} />
      <GhostButton label="Settings" onPress={() => router.push('/settings')} />
    </Screen>
  );
}

const sectionLabel = {
  fontFamily: fonts.sans,
  fontSize: 13,
  fontWeight: '500' as const,
  color: colors.muted,
};

const lineInput = {
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.surface,
  borderRadius: 12,
  paddingHorizontal: 12,
  paddingVertical: 12,
  color: colors.ink,
  fontFamily: fonts.sans,
  fontSize: 16,
};
