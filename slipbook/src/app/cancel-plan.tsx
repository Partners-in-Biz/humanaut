import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { fyRange } from '@/domain/periods';
import { Body, ErrorText, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { DisclaimerBox } from '@/components/forms';
import { buildExcelPack } from '@/services/exports';
import { shareExcel } from '@/services/shareFiles';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function CancelPlanScreen() {
  const { snapshot, book, refresh, showToast } = useApp();
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadPack() {
    if (!snapshot?.user || !snapshot.business || !book) return;
    const range = fyRange(new Date(), snapshot.business.fyEndMonth);
    const pack = buildExcelPack({
      user: { ...snapshot.user, plan: 'paid' },
      business: snapshot.business,
      range,
      expenses: snapshot.expenses,
      trips: snapshot.trips,
      vehicles: snapshot.vehicles,
      assets: snapshot.assets,
      homeOffice: snapshot.homeOffice,
      changeRequests: await book.listChangeRequests(snapshot.business.id),
      seal: null,
    });
    await shareExcel(pack, `SlipBook-full-pack.xlsx`);
    setDownloaded(true);
    showToast('Full pack downloaded');
  }

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Cancel paid</Title>
      <Body>Download a full pack first. Cloud photos are deleted 30 days after you cancel.</Body>
      <SecondaryButton label="Download full pack" onPress={() => void downloadPack()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ flex: 1, color: colors.ink, fontFamily: fonts.sans, fontSize: 16 }}>I have downloaded the pack</Text>
        <Switch value={downloaded} onValueChange={setDownloaded} />
      </View>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Cancel paid"
        onPress={async () => {
          if (!book || !snapshot?.user) return;
          try {
            await book.cancelPaid(snapshot.user.id, downloaded);
            await refresh();
            showToast('Paid cancelled');
            router.replace('/settings');
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not cancel.');
          }
        }}
      />
      <Text style={{ color: colors.muted, fontFamily: fonts.sans, lineHeight: 20 }}>{COPY.privacy}</Text>
      <DisclaimerBox />
    </Screen>
  );
}
