import { Text } from 'react-native';
import { router } from 'expo-router';
import { vehicleListLabel } from '@/domain/vehicles';
import { Body, Card, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function YearChecklistScreen() {
  const { snapshot } = useApp();
  const vehicles = snapshot?.vehicles ?? [];
  const home = snapshot?.homeOffice;

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Year-open / year-close</Title>
      <Body>Facts for the file. SlipBook does not calculate a deduction.</Body>
      {vehicles.map((v) => (
        <Card key={v.id}>
          <Text style={{ fontWeight: '600' }}>{vehicleListLabel(v)}</Text>
          <Text style={{ color: v.openingOdometerFy == null ? colors.warn : colors.muted }}>
            Opening km: {v.openingOdometerFy ?? 'not set'}
          </Text>
          <Text style={{ color: v.closingOdometerFy == null ? colors.warn : colors.muted }}>
            Closing km: {v.closingOdometerFy ?? 'not set'}
          </Text>
          <SecondaryButton label="Update" onPress={() => router.push({ pathname: '/vehicle-edit', params: { id: v.id } })} />
        </Card>
      ))}
      <Card>
        <Text style={{ fontWeight: '600' }}>Home office</Text>
        <Text style={{ color: home ? colors.muted : colors.warn }}>
          {home ? `${home.officeM2} m² of ${home.homeM2} m² (${home.percent.toFixed(2)}%)` : 'home office m² not set'}
        </Text>
        <SecondaryButton label="Set m²" onPress={() => router.push('/home-office')} />
      </Card>
      <PrimaryButton label="Done" onPress={() => router.back()} />
    </Screen>
  );
}
