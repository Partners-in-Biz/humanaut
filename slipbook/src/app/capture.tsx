import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { todayIso } from '@/lib/id';
import { pickFromCamera, pickFromLibrary } from '@/services/capture';
import { isPoorPhoto } from '@/domain/extractReceipt';
import { Body, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { setExpenseDraft } from '@/session/drafts';
import { colors } from '@/theme';

export default function CaptureScreen() {
  const { snapshot, book } = useApp();
  const [busy, setBusy] = useState(false);
  const firstSaved = snapshot?.user.firstExpenseSaved;

  async function toConfirm(photo: { uri: string; width?: number; height?: number } | null, manual: boolean) {
    if (!book || !snapshot?.user) return;
    setBusy(true);
    const today = todayIso();
    let amount = '';
    let date = today;
    let vendor = '';
    let extractedDate: string | undefined;
    let source: 'ai' | 'manual' = 'manual';
    let poorPhoto = photo ? isPoorPhoto(photo) : false;
    if (photo && !manual) {
      const allowed = await book.canExtract(snapshot.user.id);
      if (allowed) {
        const result = await book.extractIfAllowed(snapshot.user.id, photo);
        if (result.extracted) {
          source = 'ai';
          if (result.extracted.amountCents != null) amount = (result.extracted.amountCents / 100).toFixed(2);
          if (result.extracted.date) {
            date = result.extracted.date;
            extractedDate = result.extracted.date;
          }
          if (result.extracted.vendor) vendor = result.extracted.vendor;
          poorPhoto = result.extracted.poorPhoto || poorPhoto;
        }
      }
    }
    setExpenseDraft({
      photoUri: photo?.uri ?? null,
      photoWidth: photo?.width,
      photoHeight: photo?.height,
      poorPhoto,
      date,
      amount,
      vatAmount: '',
      category: 'other',
      vendor,
      whoWith: '',
      clientJob: '',
      paymentMethod: '',
      notes: '',
      billable: false,
      splitPercent: '100',
      linkedTripId: null,
      source,
      extractedDate,
    });
    setBusy(false);
    router.replace('/confirm-expense');
  }

  useEffect(() => {
    if (firstSaved) {
      void pickFromCamera().then((photo) => {
        if (photo) void toConfirm(photo, false);
      });
    }
    // first open after first save: immediate shutter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstSaved]);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Log expense</Title>
      <Body>Take the slip. Confirm on the next screen.</Body>
      <PrimaryButton
        label={busy ? 'Working…' : 'Shutter'}
        onPress={() => void pickFromCamera().then((p) => toConfirm(p, false))}
        disabled={busy}
      />
      <SecondaryButton label="Pick file" onPress={() => void pickFromLibrary().then((p) => toConfirm(p, false))} />
      <SecondaryButton label="Log without slip" onPress={() => void toConfirm(null, true)} />
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8 }}>Close</Text>
      </Pressable>
      <View />
    </Screen>
  );
}
