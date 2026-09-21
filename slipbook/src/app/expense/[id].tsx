import { Image, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CATEGORY_LABELS } from '@/domain/categories';
import { formatZarFromCents } from '@/domain/money';
import { Body, Card, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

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
        <Image source={{ uri: expense.localPhotoUri }} style={{ width: '100%', height: 200, borderRadius: 12 }} />
      ) : null}
      <Card>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>{formatZarFromCents(expense.amountCents)}</Text>
        <Text style={{ color: colors.muted }}>
          {expense.date} · {CATEGORY_LABELS[expense.category]}
        </Text>
        {expense.vatCents != null ? <Text>VAT {formatZarFromCents(expense.vatCents)}</Text> : null}
        {expense.whoWith ? <Text>{expense.whoWith}</Text> : null}
        {expense.notes ? <Text>{expense.notes}</Text> : null}
        <Text style={{ color: colors.muted }}>Posted. Changes need a request.</Text>
      </Card>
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
