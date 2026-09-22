import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { DisclaimerBox } from '@/components/forms';
import { Body, LinkRow, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';
import { Text } from 'react-native';

export default function SettingsScreen() {
  const { snapshot, signOut } = useApp();
  const user = snapshot?.user;

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Settings</Title>
      <Text style={{ color: colors.muted, fontFamily: fonts.sans, fontSize: 13 }}>Plan</Text>
      <Text style={{ fontSize: 20, fontWeight: '600', fontFamily: fonts.serif, color: colors.ink }}>
        {user?.plan === 'paid' ? 'Paid' : 'Free'}
      </Text>
      {user?.planRenewsAt ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Renews {user.planRenewsAt.slice(0, 10)}</Text>
      ) : null}
      {user?.cloudDeleteAfter ? (
        <Text style={{ color: colors.warning, fontFamily: fonts.sans, lineHeight: 20 }}>
          Cloud photos will be deleted on {user.cloudDeleteAfter}
        </Text>
      ) : null}
      <LinkRow label="Unlock the year pack" onPress={() => router.push('/paywall')} />
      <LinkRow label="Buy 100 credits — R50" onPress={() => router.push('/credits')} />
      <LinkRow label="Businesses" onPress={() => router.push('/businesses')} />
      <LinkRow label="Vehicles" onPress={() => router.push('/vehicles')} />
      <LinkRow label="Assets" onPress={() => router.push('/assets')} />
      <LinkRow label="Home office" onPress={() => router.push('/home-office')} />
      <LinkRow label="Recurring" onPress={() => router.push('/recurring')} />
      <LinkRow label="Year-open / year-close" onPress={() => router.push('/year-checklist')} />
      {user?.plan === 'paid' ? (
        <LinkRow label="Cancel paid" onPress={() => router.push('/cancel-plan')} danger />
      ) : null}
      <LinkRow
        label="Sign out"
        onPress={async () => {
          await signOut();
          router.replace('/sign-in');
        }}
      />
      <Body>{COPY.privacy}</Body>
      <DisclaimerBox />
    </Screen>
  );
}
