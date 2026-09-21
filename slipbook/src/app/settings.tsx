import { Text } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { DisclaimerBox } from '@/components/forms';
import { Body, Card, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function SettingsScreen() {
  const { snapshot, signOut } = useApp();
  const user = snapshot?.user;

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Settings</Title>
      <Card>
        <Text style={{ color: colors.muted }}>Plan</Text>
        <Text style={{ fontSize: 18, fontWeight: '600' }}>{user?.plan === 'paid' ? 'Paid' : 'Free'}</Text>
        {user?.planRenewsAt ? <Text style={{ color: colors.muted }}>Renews {user.planRenewsAt.slice(0, 10)}</Text> : null}
        {user?.cloudDeleteAfter ? (
          <Text style={{ color: colors.warn }}>Cloud photos will be deleted on {user.cloudDeleteAfter}</Text>
        ) : null}
      </Card>
      <PrimaryButton label="Unlock the year pack" onPress={() => router.push('/paywall')} />
      <SecondaryButton label="Buy 100 credits — R50" onPress={() => router.push('/credits')} />
      <SecondaryButton label="Businesses" onPress={() => router.push('/businesses')} />
      <SecondaryButton label="Vehicles" onPress={() => router.push('/vehicles')} />
      <SecondaryButton label="Assets" onPress={() => router.push('/assets')} />
      <SecondaryButton label="Home office" onPress={() => router.push('/home-office')} />
      <SecondaryButton label="Recurring" onPress={() => router.push('/recurring')} />
      <SecondaryButton label="Year-open / year-close" onPress={() => router.push('/year-checklist')} />
      {user?.plan === 'paid' ? (
        <SecondaryButton label="Cancel paid" onPress={() => router.push('/cancel-plan')} danger />
      ) : null}
      <SecondaryButton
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
