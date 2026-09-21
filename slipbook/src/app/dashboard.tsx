import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { CATEGORY_LABELS } from '@/domain/categories';
import { formatZarFromCents } from '@/domain/money';
import { dateInRange } from '@/domain/periods';
import { vehicleListLabel } from '@/domain/vehicles';
import { Card, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, space } from '@/theme';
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
  const [customStart, setCustomStart] = useState(customRange?.start ?? '');
  const [customEnd, setCustomEnd] = useState(customRange?.end ?? '');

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
          `${e.vendor ?? ''} ${e.notes ?? ''} ${e.category} ${e.clientJob ?? ''}`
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
  const outstanding = snapshot.expenses.filter((e) => !e.isExample && e.evidenceStatus === 'outstanding').length;
  const example = snapshot.expenses.find((e) => e.isExample);
  const otherBusinesses = snapshot.businesses.filter((b) => b.id !== snapshot.business?.id);
  const showMove = moveOffer && Date.now() < moveOffer.until && otherBusinesses.length > 0;

  return (
    <Screen businessName={snapshot.business.name}>
      <Title>Logbook</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PERIODS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setPeriod(p.id)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 20,
              backgroundColor: period === p.id ? colors.forest : colors.chip,
            }}>
            <Text style={{ color: period === p.id ? colors.white : colors.ink, fontSize: 13 }}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      {period === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={customStart}
            onChangeText={setCustomStart}
            placeholder="YYYY-MM-DD"
            style={chipInput}
          />
          <TextInput value={customEnd} onChangeText={setCustomEnd} placeholder="YYYY-MM-DD" style={chipInput} />
          <Pressable
            onPress={() => setCustomRange({ start: customStart, end: customEnd })}
            style={{ justifyContent: 'center' }}>
            <Text style={{ color: colors.forest, fontWeight: '600' }}>Apply</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Kpi label="Spent" value={formatZarFromCents(spent)} />
        <Kpi label="Slips" value={String(real.length)} />
        <Kpi label="Business km" value={String(km)} />
        <Kpi label="Evidence outstanding" value={String(outstanding)} />
      </View>

      {byCategory.length ? (
        <Card>
          <Text style={{ fontWeight: '600', color: colors.ink }}>Category</Text>
          {byCategory.slice(0, 6).map(([cat, cents]) => {
            const pct = spent ? Math.round((cents / spent) * 100) : 0;
            return (
              <View key={cat} style={{ gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]} · {formatZarFromCents(cents)}
                </Text>
                <View style={{ height: 8, backgroundColor: colors.chip, borderRadius: 8 }}>
                  <View style={{ width: `${pct}%`, height: 8, backgroundColor: colors.forest, borderRadius: 8 }} />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}

      {monthly.length ? (
        <Card>
          <Text style={{ fontWeight: '600' }}>This financial year</Text>
          {monthly.map(([month, cents]) => (
            <Text key={month} style={{ color: colors.muted }}>
              {month} · {formatZarFromCents(cents)}
            </Text>
          ))}
        </Card>
      ) : null}

      {snapshot.health.map((line) => (
        <Text key={line} style={{ color: colors.warn }}>
          {line}
        </Text>
      ))}

      {snapshot.dueRecurring.map((item) => (
        <Card key={item.id}>
          <Text style={{ fontSize: 16, color: colors.ink }}>
            {item.payee} — {formatZarFromCents(item.amountCents)} due today
          </Text>
          <PrimaryButton
            label={COPY.confirm}
            onPress={async () => {
              try {
                await book.confirmRecurring(snapshot.user.id, item.id);
                await refresh();
                showToast(COPY.savedOnThisPhone);
              } catch (e) {
                if (e instanceof AppError && e.code === 'sealed') showToast(e.message);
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
        </Card>
      ))}

      {showMove && moveOffer ? (
        <Card>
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
        </Card>
      ) : null}

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search"
        placeholderTextColor={colors.muted}
        style={chipInput}
      />

      <PrimaryButton label={COPY.logExpense} onPress={() => router.push('/capture')} />
      <SecondaryButton label={COPY.logTrip} onPress={() => router.push('/confirm-trip')} />
      <SecondaryButton label={COPY.export} onPress={() => router.push('/export')} />

      {example ? (
        <Card>
          <Text style={{ fontWeight: '600' }}>{COPY.exampleRow}</Text>
          <Text style={{ color: colors.muted }}>{COPY.logNextSlip}</Text>
          <SecondaryButton
            label="Delete"
            onPress={async () => {
              await book.deleteExample(example.id);
              await refresh();
            }}
          />
        </Card>
      ) : real.length === 0 ? (
        <Text style={{ color: colors.muted }}>{COPY.logNextSlip}</Text>
      ) : null}

      {filtered.expenses.map((e) => (
        <Pressable key={e.id} onPress={() => router.push(`/expense/${e.id}`)}>
          <Card>
            <Text style={{ fontWeight: '600', color: colors.ink }}>
              {e.vendor || CATEGORY_LABELS[e.category]} · {formatZarFromCents(e.amountCents)}
            </Text>
            <Text style={{ color: colors.muted }}>
              {e.date} · {CATEGORY_LABELS[e.category]}
              {e.evidenceStatus === 'outstanding' ? ' · no photo' : ''}
            </Text>
          </Card>
        </Pressable>
      ))}
      {filtered.trips.map((t) => {
        const vehicle = snapshot.vehicles.find((v) => v.id === t.vehicleId);
        return (
          <Pressable key={t.id} onPress={() => router.push(`/trip/${t.id}`)}>
            <Card>
              <Text style={{ fontWeight: '600' }}>
                {t.fromPlace} → {t.toPlace} · {t.tripKm} km
              </Text>
              <Text style={{ color: colors.muted }}>
                {t.date} · {vehicle ? vehicleListLabel(vehicle) : ''} · {t.reason}
              </Text>
            </Card>
          </Pressable>
        );
      })}

      <View style={{ height: space.md }} />
      <SecondaryButton label="Evidence outstanding" onPress={() => router.push('/evidence')} />
      <SecondaryButton label="Settings" onPress={() => router.push('/settings')} />
    </Screen>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ minWidth: 140, flexGrow: 1, backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: '700', color: colors.ink }}>{value}</Text>
    </View>
  );
}

const chipInput = {
  flex: 1,
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.surface,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  color: colors.ink,
};
