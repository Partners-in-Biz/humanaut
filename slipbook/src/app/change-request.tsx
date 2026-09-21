import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { COPY } from '@/domain/copy';
import { ErrorText, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';

export default function ChangeRequestScreen() {
  const params = useLocalSearchParams<{
    targetType: 'expense' | 'trip' | 'move_business';
    targetId: string;
    field: string;
    oldValue?: string;
  }>();
  const { snapshot, book, refresh, showToast } = useApp();
  const [newValue, setNewValue] = useState('');
  const [why, setWhy] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Request a change</Title>
      <Field label="Field" value={params.field ?? ''} onChangeText={() => undefined} />
      <Field label="Old" value={params.oldValue ?? ''} onChangeText={() => undefined} />
      <Field label="New" value={newValue} onChangeText={setNewValue} />
      <Field label="Why" value={why} onChangeText={setWhy} multiline />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Submit"
        onPress={async () => {
          if (!book || !snapshot?.business) return;
          try {
            await book.applyChangeRequest({
              businessId: snapshot.business.id,
              targetType: params.targetType ?? 'expense',
              targetId: params.targetId,
              field: params.field,
              oldValue: params.oldValue ?? null,
              newValue,
              why,
            });
            await refresh();
            showToast(COPY.savedOnThisPhone);
            router.back();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not apply.');
            if (e instanceof AppError) setError(e.message);
          }
        }}
      />
    </Screen>
  );
}
