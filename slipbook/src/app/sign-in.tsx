import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { DisclaimerBox } from '@/components/forms';
import { ErrorText, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function SignInScreen() {
  const { signIn, refresh } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onGoogle() {
    setBusy(true);
    setError(null);
    try {
      const result = await signIn({
        sub: 'google-local-slipbook',
        email: 'me@gmail.com',
        firstName: 'there',
      });
      await refresh();
      if (result && result.businessCount > 1) router.replace('/business-picker');
      else router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text style={{ fontFamily: fonts.serif, fontSize: 22, fontWeight: '600', color: colors.stamp }}>SlipBook</Text>
      <View style={{ height: 1, backgroundColor: colors.margin, width: 48 }} />
      <Title>Capture proof. Hand over a file.</Title>
      <Text style={{ fontSize: 16, color: colors.muted, lineHeight: 24, fontFamily: fonts.sans }}>
        A digital logbook for South African solopreneurs. English. ZAR.
      </Text>
      <PrimaryButton label={busy ? 'Signing in…' : 'Continue with Google'} onPress={onGoogle} disabled={busy} />
      <ErrorText>{error}</ErrorText>
      <View style={{ height: 8 }} />
      <DisclaimerBox />
      <Text style={{ fontSize: 13, color: colors.muted, fontFamily: fonts.sans, lineHeight: 19 }}>
        {COPY.creditsOnlyPayForAi}
      </Text>
    </Screen>
  );
}
