import { Image, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CATEGORY_LABELS } from '@/domain/categories';
import { formatZarFromCents } from '@/domain/money';
import { Body, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts, radius } from '@/theme';

export default function ExpenseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { snapshot } = useApp();
  const expense = snapshot?.expenses.find((e) => e.id === id);
  if (!expense) {
    return (
      <Screen>
        <Title>Expense</Title>
        <Body>Not found.</Body>
      </Screen>
    );
  }
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>{expense.vendor || CATEGORY_LABELS[expense.category]}</Title>
      {expense.localPhotoUri ? (
        <Image
          source={{ uri: expense.localPhotoUri }}
          style={{
            width: '100%',
            height: 200,
            borderRadius: radius,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        />
      ) : null}
      <Text style={{ fontSize: 28, fontFamily: fonts.mono, fontWeight: '500', color: colors.ink }}>
        {formatZarFromCents(expense.amountCents)}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>
        {expense.date} · {CATEGORY_LABELS[expense.category]}
      </Text>
      {expense.vatCents != null ? (
        <Text style={{ fontFamily: fonts.sans, color: colors.ink }}>VAT {formatZarFromCents(expense.vatCents)}</Text>
      ) : null}
      {expense.whoWith ? <Text style={{ fontFamily: fonts.sans, color: colors.ink }}>{expense.whoWith}</Text> : null}
      {expense.notes ? <Text style={{ fontFamily: fonts.sans, color: colors.ink }}>{expense.notes}</Text> : null}
      <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Posted. Changes need a request.</Text>
      <SecondaryButton
        label="Request a change"
        onPress={() =>
          router.push({
            pathname: '/change-request',
            params: {
              targetType: 'expense',
              targetId: expense.id,
              field: 'vendor',
              oldValue: expense.vendor ?? '',
            },
          })
        }
      />
    </Screen>
  );
}
