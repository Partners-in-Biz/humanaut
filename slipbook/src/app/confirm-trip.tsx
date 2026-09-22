import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { todayIso } from '@/lib/id';
import { vehicleListLabel } from '@/domain/vehicles';
import { AdditionalInformation } from '@/components/forms';
import { ErrorText, Field, Label, PrimaryButton, RadioRow, Screen, SecondaryButton, Title } from '@/components/ui';
import { pickFromCamera } from '@/services/capture';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';
import { getTripDraft } from '@/session/drafts';
import { colors, fonts } from '@/theme';

export default function ConfirmTripScreen() {
  const { snapshot, book, refresh, showToast } = useApp();
  const draft = getTripDraft();
  const [vehicleId, setVehicleId] = useState(draft?.vehicleId ?? snapshot?.vehicles[0]?.id ?? '');
  const [date, setDate] = useState(draft?.date ?? todayIso());
  const [fromPlace, setFromPlace] = useState(draft?.fromPlace ?? '');
  const [toPlace, setToPlace] = useState(draft?.toPlace ?? '');
  const [reason, setReason] = useState(draft?.reason ?? '');
  const [kmMethod, setKmMethod] = useState<'odometer' | 'typed'>(draft?.kmMethod ?? 'typed');
  const [openKm, setOpenKm] = useState(draft?.openKm ?? '');
  const [closeKm, setCloseKm] = useState(draft?.closeKm ?? '');
  const [tripKm, setTripKm] = useState(draft?.tripKm ?? '');
  const [linkedExpenseId, setLinkedExpenseId] = useState<string | null>(draft?.linkedExpenseId ?? null);
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [clientJob, setClientJob] = useState(draft?.clientJob ?? '');
  const [openPhoto, setOpenPhoto] = useState<string | null>(draft?.openPhotoUri ?? null);
  const [closePhoto, setClosePhoto] = useState<string | null>(draft?.closePhotoUri ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function maybeExtract(uri: string, which: 'open' | 'close') {
    if (!book || !snapshot?.user) return;
    if (!(await book.canExtract(snapshot.user.id))) return;
    const result = await book.extractIfAllowed(snapshot.user.id, { uri });
    if (result.extracted?.odometerKm != null) {
      if (which === 'open') setOpenKm(String(result.extracted.odometerKm));
      else setCloseKm(String(result.extracted.odometerKm));
    }
  }

  async function save() {
    if (!book || !snapshot?.user || !snapshot.business) return;
    const open = openKm ? Number(openKm.replace(',', '.')) : null;
    const close = closeKm ? Number(closeKm.replace(',', '.')) : null;
    let km = Number(tripKm.replace(',', '.'));
    if (kmMethod === 'odometer' && open != null && close != null) km = close - open;
    setBusy(true);
    setError(null);
    try {
      const saved = await book.saveTrip(snapshot.user.id, {
        businessId: snapshot.business.id,
        vehicleId,
        date,
        fromPlace,
        toPlace,
        reason,
        openKm: open,
        closeKm: close,
        tripKm: km,
        linkedExpenseId,
        notes,
        clientJob,
        localOpenPhotoUri: openPhoto,
        localClosePhotoUri: closePhoto,
        source: openPhoto || closePhoto ? 'ai' : 'manual',
      });
      await refresh();
      showToast(saved.toast);
      router.replace('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      if (e instanceof AppError && e.code.startsWith('paywall')) router.push('/paywall');
    } finally {
      setBusy(false);
    }
  }

  if (!snapshot?.vehicles.length) {
    return (
      <Screen businessName={snapshot?.business?.name}>
        <Title>Log trip</Title>
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Add a vehicle first.</Text>
        <PrimaryButton label="Vehicles" onPress={() => router.push('/vehicles')} />
      </Screen>
    );
  }

  return (
    <Screen businessName={snapshot.business?.name}>
      <Title>Confirm trip</Title>
      <Label>Vehicle</Label>
      {snapshot.vehicles.map((v) => (
        <RadioRow
          key={v.id}
          selected={vehicleId === v.id}
          label={vehicleListLabel(v)}
          onPress={() => setVehicleId(v.id)}
        />
      ))}
      <Field label="Date" value={date} onChangeText={setDate} />
      <Field label="From" value={fromPlace} onChangeText={setFromPlace} />
      <Field label="To" value={toPlace} onChangeText={setToPlace} />
      <Field label="Reason" value={reason} onChangeText={setReason} />
      <Label>Km</Label>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Pressable onPress={() => setKmMethod('odometer')}>
          <Text
            style={{
              color: kmMethod === 'odometer' ? colors.action : colors.ink,
              fontFamily: fonts.sans,
              fontSize: 16,
              borderBottomWidth: kmMethod === 'odometer' ? 2 : 0,
              borderBottomColor: colors.action,
              paddingBottom: 2,
            }}>
            Opening + closing
          </Text>
        </Pressable>
        <Pressable onPress={() => setKmMethod('typed')}>
          <Text
            style={{
              color: kmMethod === 'typed' ? colors.action : colors.ink,
              fontFamily: fonts.sans,
              fontSize: 16,
              borderBottomWidth: kmMethod === 'typed' ? 2 : 0,
              borderBottomColor: colors.action,
              paddingBottom: 2,
            }}>
            Typed trip km
          </Text>
        </Pressable>
      </View>
      {kmMethod === 'odometer' ? (
        <>
          <Field label="Opening km" value={openKm} onChangeText={setOpenKm} keyboardType="decimal-pad" />
          <Field label="Closing km" value={closeKm} onChangeText={setCloseKm} keyboardType="decimal-pad" />
          <SecondaryButton
            label={openPhoto ? 'Opening photo attached' : 'Opening odometer photo'}
            onPress={() =>
              void pickFromCamera().then((p) => {
                if (!p) return;
                setOpenPhoto(p.uri);
                void maybeExtract(p.uri, 'open');
              })
            }
          />
          <SecondaryButton
            label={closePhoto ? 'Closing photo attached' : 'Closing odometer photo'}
            onPress={() =>
              void pickFromCamera().then((p) => {
                if (!p) return;
                setClosePhoto(p.uri);
                void maybeExtract(p.uri, 'close');
              })
            }
          />
        </>
      ) : (
        <Field label="Trip km" value={tripKm} onChangeText={setTripKm} keyboardType="decimal-pad" />
      )}
      <AdditionalInformation>
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Link to slip</Text>
        {(snapshot.expenses.filter((e) => !e.isExample) ?? []).slice(0, 8).map((e) => (
          <Pressable key={e.id} onPress={() => setLinkedExpenseId(e.id)}>
            <Text
              style={{
                color: linkedExpenseId === e.id ? colors.action : colors.ink,
                fontFamily: fonts.sans,
              }}>
              {e.date} · {e.vendor ?? e.category}
            </Text>
          </Pressable>
        ))}
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        <Field label="Client / job" value={clientJob} onChangeText={setClientJob} />
      </AdditionalInformation>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton label={busy ? 'Saving…' : COPY.save} onPress={() => void save()} disabled={busy} />
    </Screen>
  );
}
