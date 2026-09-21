import { Text, View } from 'react-native';
import { formatZarFromCents } from '@/domain/money';
import { CATEGORY_LABELS } from '@/domain/categories';
import { GhostButton, LedgerRow, Screen, Title } from '@/components/ui';
import { pickFromCamera } from '@/services/capture';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function EvidenceScreen() {
  const { snapshot, book, refresh, showToast } = useApp();
  const rows = snapshot?.expenses.filter((e) => !e.isExample && e.evidenceStatus === 'outstanding') ?? [];

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Evidence outstanding</Title>
      {rows.length === 0 ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Nothing waiting.</Text>
      ) : null}
      {rows.map((e) => (
        <View key={e.id}>
          <LedgerRow
            kicker={e.date}
            title={e.vendor || CATEGORY_LABELS[e.category]}
            amount={formatZarFromCents(e.amountCents)}
          />
          <GhostButton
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
        </View>
      ))}
    </Screen>
  );
}
