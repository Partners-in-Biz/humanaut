import { Text } from 'react-native';
import { router } from 'expo-router';
import { formatZarFromCents } from '@/domain/money';
import { CATEGORY_LABELS } from '@/domain/categories';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function RecurringScreen() {
  const { snapshot } = useApp();
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Recurring</Title>
      <PrimaryButton label="Add template" onPress={() => router.push('/recurring-edit')} />
      {(snapshot?.recurring ?? []).map((r) => (
        <Card key={r.id}>
          <Text style={{ fontWeight: '600', fontFamily: fonts.sans, color: colors.ink }}>
            {r.payee} {formatZarFromCents(r.amountCents)}
          </Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>
            {CATEGORY_LABELS[r.category]} · {r.cadence} · next {r.nextDueOn}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
