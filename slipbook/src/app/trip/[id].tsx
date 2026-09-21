import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { vehicleListLabel } from '@/domain/vehicles';
import { Body, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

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
        {trip.fromPlace} to {trip.toPlace}
      </Title>
      <Text style={{ fontSize: 28, fontFamily: fonts.mono, fontWeight: '500', color: colors.ink }}>
        {trip.tripKm} km
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>{trip.date}</Text>
      {vehicle ? (
        <Text style={{ fontFamily: fonts.sans, color: colors.ink }}>{vehicleListLabel(vehicle)}</Text>
      ) : null}
      <Text style={{ fontFamily: fonts.sans, color: colors.ink }}>{trip.reason}</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Posted. Changes need a request.</Text>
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
