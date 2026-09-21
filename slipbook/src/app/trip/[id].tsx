import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { vehicleListLabel } from '@/domain/vehicles';
import { Body, Card, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { snapshot } = useApp();
  const trip = snapshot?.trips.find((t) => t.id === id);
  const vehicle = snapshot?.vehicles.find((v) => v.id === trip?.vehicleId);
  if (!trip) {
    return (
      <Screen>
        <Title>Trip</Title>
        <Body>Not found.</Body>
      </Screen>
    );
  }
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>
        {trip.fromPlace} → {trip.toPlace}
      </Title>
      <Card>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>{trip.tripKm} km</Text>
        <Text style={{ color: colors.muted }}>{trip.date}</Text>
        {vehicle ? <Text>{vehicleListLabel(vehicle)}</Text> : null}
        <Text>{trip.reason}</Text>
        <Text style={{ color: colors.muted }}>Posted. Changes need a request.</Text>
      </Card>
      <SecondaryButton
        label="Request a change"
        onPress={() =>
          router.push({
            pathname: '/change-request',
            params: {
              targetType: 'trip',
              targetId: trip.id,
              field: 'reason',
              oldValue: trip.reason,
            },
          })
        }
      />
    </Screen>
  );
}
