import { COPY } from '@/domain/copy';
import { Body, PrimaryButton, Screen, Title } from '@/components/ui';
import { DisclaimerBox } from '@/components/forms';
import { useApp } from '@/session/AppProvider';
import { router } from 'expo-router';

export default function CreditsScreen() {
  const { snapshot, book, refresh, showToast } = useApp();

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>AI credits</Title>
      <Body>{COPY.zeroReadsLeft}</Body>
      <Body>{COPY.creditsOnlyPayForAi}</Body>
      <PrimaryButton
        label="Buy 100 — R50"
        onPress={async () => {
          if (!book || !snapshot?.user) return;
          await book.buyCreditPack(snapshot.user.id);
          await refresh();
          showToast('100 credits added');
          router.back();
        }}
      />
      <DisclaimerBox />
    </Screen>
  );
}
