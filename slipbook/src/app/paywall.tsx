import { Text } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { DisclaimerBox } from '@/components/forms';
import { Body, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function PaywallScreen() {
  const { snapshot, book, refresh, showToast } = useApp();

  async function buy(kind: 'month' | 'year') {
    if (!book || !snapshot?.user) return;
    await book.setPaid(snapshot.user.id, kind);
    await refresh();
    showToast('Paid plan is on');
    router.back();
  }

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>{COPY.paywallYear}</Title>
      <Body>R99 / month or R1,010 / year (15% off). Cloud, three businesses, year pack, second photo.</Body>
      <PrimaryButton label="R99 / month" onPress={() => void buy('month')} />
      <SecondaryButton label="R1,010 / year" onPress={() => void buy('year')} />
      <Text style={{ color: colors.muted, fontFamily: fonts.sans, lineHeight: 20 }}>{COPY.creditsOnlyPayForAi}</Text>
      <SecondaryButton label="Buy 100 credits — R50" onPress={() => router.push('/credits')} />
      <DisclaimerBox />
    </Screen>
  );
}
