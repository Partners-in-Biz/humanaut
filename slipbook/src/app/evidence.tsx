import { Text } from 'react-native';
import { router } from 'expo-router';
import { formatZarFromCents } from '@/domain/money';
import { CATEGORY_LABELS } from '@/domain/categories';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { pickFromCamera } from '@/services/capture';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function EvidenceScreen() {
  const { snapshot, book, refresh, showToast } = useApp();
  const rows = snapshot?.expenses.filter((e) => !e.isExample && e.evidenceStatus === 'outstanding') ?? [];

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Evidence outstanding</Title>
      {rows.length === 0 ? <Text style={{ color: colors.muted }}>Nothing waiting.</Text> : null}
      {rows.map((e) => (
        <Card key={e.id}>
          <Text style={{ fontWeight: '600' }}>
            {e.vendor || CATEGORY_LABELS[e.category]} · {formatZarFromCents(e.amountCents)}
          </Text>
          <Text style={{ color: colors.muted }}>{e.date}</Text>
          <PrimaryButton
            label="Attach photo"
            onPress={async () => {
              if (!book || !snapshot?.user) return;
              const photo = await pickFromCamera();
              if (!photo) return;
              await book.attachProof(e.id, photo.uri, snapshot.user.id);
              await refresh();
              showToast('Saved on this phone');
            }}
          />
        </Card>
      ))}
    </Screen>
  );
}
