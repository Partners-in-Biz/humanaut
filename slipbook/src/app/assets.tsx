import { Text } from 'react-native';
import { router } from 'expo-router';
import { formatZarFromCents } from '@/domain/money';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function AssetsScreen() {
  const { snapshot } = useApp();
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Assets</Title>
      <PrimaryButton label="Add asset" onPress={() => router.push('/asset-edit')} />
      {(snapshot?.assets ?? []).map((a) => (
        <Card key={a.id}>
          <Text style={{ fontWeight: '600' }}>{a.label}</Text>
          <Text style={{ color: colors.muted }}>
            {formatZarFromCents(a.costCents)} · in use {a.inUseOn}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
