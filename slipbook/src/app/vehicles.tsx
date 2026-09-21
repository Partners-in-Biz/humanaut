import { Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { vehicleListLabel, vehicleSubtitle } from '@/domain/vehicles';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function VehiclesScreen() {
  const { snapshot } = useApp();
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Vehicles</Title>
      <PrimaryButton label="Add vehicle" onPress={() => router.push('/vehicle-edit')} />
      {(snapshot?.vehicles ?? []).map((v) => (
        <Pressable key={v.id} onPress={() => router.push({ pathname: '/vehicle-edit', params: { id: v.id } })}>
          <Card>
            <Text style={{ fontWeight: '600', color: colors.ink, fontFamily: fonts.sans }}>{vehicleListLabel(v)}</Text>
            {vehicleSubtitle(v) ? <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>{vehicleSubtitle(v)}</Text> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
