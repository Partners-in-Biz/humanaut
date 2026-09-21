import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AdditionalInformation } from '@/components/forms';
import { ErrorText, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';

export default function VehicleEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { snapshot, book, refresh } = useApp();
  const existing = snapshot?.vehicles.find((v) => v.id === id);
  const [registration, setRegistration] = useState(existing?.registration ?? '');
  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [current, setCurrent] = useState(existing?.currentOdometer?.toString() ?? '');
  const [opening, setOpening] = useState(existing?.openingOdometerFy?.toString() ?? '');
  const [make, setMake] = useState(existing?.make ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [year, setYear] = useState(existing?.year?.toString() ?? '');
  const [colour, setColour] = useState(existing?.colour ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>{existing ? 'Vehicle' : 'Add vehicle'}</Title>
      <Field label="Registration" value={registration} onChangeText={setRegistration} autoCapitalize="characters" />
      <Field label="Nickname" value={nickname} onChangeText={setNickname} />
      <Field label="Current odometer" value={current} onChangeText={setCurrent} keyboardType="decimal-pad" />
      <Field label="FY opening odometer" value={opening} onChangeText={setOpening} keyboardType="decimal-pad" />
      <AdditionalInformation>
        <Field label="Make" value={make} onChangeText={setMake} />
        <Field label="Model" value={model} onChangeText={setModel} />
        <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
        <Field label="Colour" value={colour} onChangeText={setColour} />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      </AdditionalInformation>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        label="Save"
        onPress={async () => {
          if (!book || !snapshot?.user || !snapshot.business) return;
          try {
            if (existing) {
              await book.updateVehicleOdometer(existing.id, {
                openingOdometerFy: opening ? Number(opening) : null,
                currentOdometer: current ? Number(current) : null,
              });
            } else {
              await book.createVehicle(snapshot.user.id, {
                businessId: snapshot.business.id,
                registration,
                nickname,
                make,
                model,
                year: year ? Number(year) : null,
                colour,
                notes,
                openingOdometerFy: opening ? Number(opening) : null,
                currentOdometer: current ? Number(current) : null,
              });
            }
            await refresh();
            router.back();
          } catch (e) {
            if (e instanceof AppError && e.code.startsWith('paywall')) router.push('/paywall');
            else setError(e instanceof Error ? e.message : 'Could not save.');
          }
        }}
      />
    </Screen>
  );
}
