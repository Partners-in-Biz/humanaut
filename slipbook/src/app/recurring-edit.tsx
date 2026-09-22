import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@/domain/categories';
import { parseAmountToCents } from '@/domain/money';
import { todayIso } from '@/lib/id';
import { ErrorText, Field, Label, PrimaryButton, Screen, Title, ChoiceWrap } from '@/components/ui';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function RecurringEditScreen() {
  const { snapshot, book, refresh } = useApp();
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('software_subs');
  const [cadence, setCadence] = useState<'monthly' | 'yearly'>('monthly');
  const [nextDueOn, setNextDueOn] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Recurring template</Title>
      <Field label="Payee" value={payee} onChangeText={setPayee} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Label>Category</Label>
      <ChoiceWrap
        options={CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id] }))}
        value={category}
        onChange={(id) => setCategory(id as Category)}
      />
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Pressable onPress={() => setCadence('monthly')}>
          <Text
            style={{
              color: cadence === 'monthly' ? colors.action : colors.ink,
              fontFamily: fonts.sans,
              fontSize: 16,
              borderBottomWidth: cadence === 'monthly' ? 2 : 0,
              borderBottomColor: colors.action,
              paddingBottom: 2,
            }}>
            Monthly
          </Text>
        </Pressable>
        <Pressable onPress={() => setCadence('yearly')}>
          <Text
            style={{
              color: cadence === 'yearly' ? colors.action : colors.ink,
              fontFamily: fonts.sans,
              fontSize: 16,
              borderBottomWidth: cadence === 'yearly' ? 2 : 0,
              borderBottomColor: colors.action,
              paddingBottom: 2,
            }}>
            Yearly
          </Text>
        </Pressable>
      </View>
      <Field label="Next due on" value={nextDueOn} onChangeText={setNextDueOn} />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Save"
        onPress={async () => {
          if (!book || !snapshot?.user || !snapshot.business) return;
          const cents = parseAmountToCents(amount);
          if (cents == null) {
            setError('Amount is required.');
            return;
          }
          try {
            await book.createRecurring(snapshot.user.id, {
              businessId: snapshot.business.id,
              payee,
              amountCents: cents,
              category,
              cadence,
              nextDueOn,
            });
            await refresh();
            router.back();
          } catch (e) {
            if (e instanceof AppError && e.code.startsWith('paywall')) router.push('/paywall');
            else setError(e instanceof Error ? e.message : 'Could not save.');
          }
        }}
      />
    </Screen>
  );
}
