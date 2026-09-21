import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { Body, ErrorText, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function HomeOfficeScreen() {
  const { snapshot, book, refresh } = useApp();
  const existing = snapshot?.homeOffice;
  const [home, setHome] = useState(existing?.homeM2?.toString() ?? '');
  const [office, setOffice] = useState(existing?.officeM2?.toString() ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Home office</Title>
      <Body>Working paper only. SlipBook stores the percentage. It does not calculate a deduction.</Body>
      <Field label="Home m²" value={home} onChangeText={setHome} keyboardType="decimal-pad" />
      <Field label="Office m²" value={office} onChangeText={setOffice} keyboardType="decimal-pad" />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      {existing ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Stored share: {existing.percent.toFixed(2)}%</Text>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Save"
        onPress={async () => {
          if (!book || !snapshot?.business) return;
          try {
            await book.upsertHomeOffice({
              businessId: snapshot.business.id,
              homeM2: Number(home.replace(',', '.')),
              officeM2: Number(office.replace(',', '.')),
              notes,
            });
            await refresh();
            router.back();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not save.');
          }
        }}
      />
    </Screen>
  );
}
