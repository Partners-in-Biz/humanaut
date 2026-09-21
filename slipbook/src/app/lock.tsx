import { useState } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { Body, ErrorText, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';

export default function LockScreen() {
  const { unlock, snapshot } = useApp();
  const [error, setError] = useState<string | null>(null);

  function continueUnlocked() {
    unlock();
    if ((snapshot?.businesses.length ?? 0) > 1) router.replace('/business-picker');
    else router.replace('/');
  }

  async function biometrics() {
    setError(null);
    if (Platform.OS === 'web') {
      continueUnlocked();
      return;
    }
    const has = await LocalAuthentication.hasHardwareAsync();
    const enrolled = has && (await LocalAuthentication.isEnrolledAsync());
    if (!enrolled) {
      continueUnlocked();
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Open SlipBook',
    });
    if (result.success) continueUnlocked();
    else setError('Could not unlock. Use Google.');
  }

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Welcome back</Title>
      <Body>Unlock this phone to open your logbook.</Body>
      <PrimaryButton label="Unlock" onPress={() => void biometrics()} />
      <SecondaryButton label="Continue with Google" onPress={continueUnlocked} />
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}
