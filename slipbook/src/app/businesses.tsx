import { Text } from 'react-native';
import { router } from 'expo-router';
import { Card, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function BusinessesScreen() {
  const { snapshot, selectBusiness, refresh, book } = useApp();
  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Businesses</Title>
      <PrimaryButton label="Add business" onPress={() => router.push('/business-create')} />
      {(snapshot?.businesses ?? []).map((b) => (
        <Card key={b.id}>
          <Text style={{ fontWeight: '600', fontSize: 16 }}>{b.name}</Text>
          <Text style={{ color: colors.muted }}>{b.vatStatus === 'none' ? 'Not registered' : `VAT ${b.vatNumber}`}</Text>
          <SecondaryButton
            label="Work here"
            onPress={async () => {
              await selectBusiness(b.id);
              await refresh();
              router.replace('/dashboard');
            }}
          />
          <SecondaryButton
            label="Archive"
            danger
            onPress={async () => {
              if (!book) return;
              await book.archiveBusiness(b.id);
              await refresh();
            }}
          />
        </Card>
      ))}
    </Screen>
  );
}
