import { useState } from 'react';
import { router } from 'expo-router';
import { todayIso } from '@/lib/id';
import { parseAmountToCents } from '@/domain/money';
import { AdditionalInformation } from '@/components/forms';
import { ErrorText, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { pickFromLibrary } from '@/services/capture';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';

export default function AssetEditScreen() {
  const { snapshot, book, refresh } = useApp();
  const [label, setLabel] = useState('');
  const [cost, setCost] = useState('');
  const [inUseOn, setInUseOn] = useState(todayIso());
  const [serial, setSerial] = useState('');
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Add asset</Title>
      <Field label="Label" value={label} onChangeText={setLabel} />
      <Field label="Cost" value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
      <Field label="In use on" value={inUseOn} onChangeText={setInUseOn} />
      <PrimaryButton
        label={photoUri ? 'Photo attached' : 'Photo'}
        onPress={() =>
          void pickFromLibrary().then((p) => {
            if (p) setPhotoUri(p.uri);
          })
        }
      />
      <AdditionalInformation>
        <Field label="Serial" value={serial} onChangeText={setSerial} />
        <Field label="Supplier" value={supplier} onChangeText={setSupplier} />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      </AdditionalInformation>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Save"
        onPress={async () => {
          if (!book || !snapshot?.user || !snapshot.business) return;
          const cents = parseAmountToCents(cost);
          if (cents == null) {
            setError('Cost is required.');
            return;
          }
          try {
            await book.createAsset(snapshot.user.id, {
              businessId: snapshot.business.id,
              label,
              costCents: cents,
              inUseOn,
              photoUri,
              serial,
              supplier,
              notes,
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
