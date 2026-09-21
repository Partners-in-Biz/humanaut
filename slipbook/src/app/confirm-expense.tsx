import { useMemo, useRef, useState } from 'react';
import { Image, Pressable, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { CATEGORIES, CATEGORY_LABELS, needsEntertainmentNote, SOFT_NOTE_CATEGORIES } from '@/domain/categories';
import { parseAmountToCents } from '@/domain/money';
import { todayIso } from '@/lib/id';
import { isVatRegistered } from '@/domain/vat';
import { secondPhotoAllowed } from '@/domain/caps';
import { AdditionalInformation } from '@/components/forms';
import {
  ChoiceWrap,
  ErrorText,
  Field,
  Label,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Title,
  WarnBanner,
} from '@/components/ui';
import { pickFromCamera } from '@/services/capture';
import { AppError } from '@/services/logbook';
import { useApp } from '@/session/AppProvider';
import { getExpenseDraft, setExpenseDraft } from '@/session/drafts';
import { colors, fonts, radius } from '@/theme';

export default function ConfirmExpenseScreen() {
  const { snapshot, book, refresh, showToast, setMoveOffer } = useApp();
  const initial = getExpenseDraft();
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const amountRef = useRef(amount);
  amountRef.current = amount;
  const [vatAmount, setVatAmount] = useState(initial?.vatAmount ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'other');
  const [vendor, setVendor] = useState(initial?.vendor ?? '');
  const [whoWith, setWhoWith] = useState(initial?.whoWith ?? '');
  const [clientJob, setClientJob] = useState(initial?.clientJob ?? '');
  const [paymentMethod, setPaymentMethod] = useState(initial?.paymentMethod ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [billable, setBillable] = useState(initial?.billable ?? false);
  const [splitPercent, setSplitPercent] = useState(initial?.splitPercent ?? '100');
  const [linkedTripId, setLinkedTripId] = useState<string | null>(initial?.linkedTripId ?? null);
  const [photoUri, setPhotoUri] = useState(initial?.photoUri ?? null);
  const [photoUri2, setPhotoUri2] = useState(initial?.photoUri2 ?? null);
  const [poorPhoto, setPoorPhoto] = useState(initial?.poorPhoto ?? false);
  const [useSlipDate, setUseSlipDate] = useState(true);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [vendorHits, setVendorHits] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const vatOn = snapshot?.business ? isVatRegistered(snapshot.business.vatStatus) : false;
  const today = todayIso();
  const extractedDate = initial?.extractedDate;
  const dateDiffers = Boolean(extractedDate && extractedDate !== today);

  const duplicate = useMemo(() => {
    const cents = parseAmountToCents(amount);
    if (cents == null || !snapshot) return false;
    return snapshot.expenses.some(
      (e) =>
        !e.isExample &&
        e.date === date &&
        e.amountCents === cents &&
        (e.vendor ?? '').trim().toLowerCase() === vendor.trim().toLowerCase(),
    );
  }, [amount, date, vendor, snapshot]);

  async function onVendor(text: string) {
    setVendor(text);
    if (!book || !snapshot?.business || text.length < 1) {
      setVendorHits([]);
      return;
    }
    setVendorHits(await book.vendorSuggestions(snapshot.business.id, text));
  }

  async function save() {
    if (!book || !snapshot?.user || !snapshot.business) return;
    const cents = parseAmountToCents(amountRef.current);
    if (cents == null) {
      setError('Amount is required.');
      return;
    }
    const vatCents = vatOn ? parseAmountToCents(vatAmount) : null;
    setBusy(true);
    setError(null);
    try {
      const saved = await book.saveExpense(snapshot.user.id, {
        businessId: snapshot.business.id,
        date: dateDiffers && !useSlipDate ? today : date,
        amountCents: cents,
        vatCents,
        category,
        vendor,
        whoWith,
        clientJob,
        paymentMethod,
        notes,
        billable,
        splitBusinessPercent: Number(splitPercent) || 100,
        localPhotoUri: photoUri,
        localPhotoUri2: photoUri2,
        linkedTripId,
        source: initial?.source ?? 'manual',
        allowDuplicate,
      });
      setExpenseDraft(null);
      setMoveOffer({ expenseId: saved.expense.id, until: Date.now() + 3 * 60 * 1000 });
      await refresh();
      showToast(saved.toast);
      router.replace('/dashboard');
    } catch (e) {
      if (e instanceof AppError && e.code === 'duplicate') {
        setAllowDuplicate(true);
        setError(COPY.duplicate);
      } else if (e instanceof AppError && e.code.startsWith('paywall')) {
        router.push('/paywall');
      } else {
        setError(e instanceof Error ? e.message : 'Could not save.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Confirm expense</Title>
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={{
            width: '100%',
            height: 180,
            borderRadius: radius,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        />
      ) : (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>No slip attached</Text>
      )}
      <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <Field label="Amount" value={amount} onChangeText={setAmount} placeholder="450,00" />
      <Label>Category</Label>
      <ChoiceWrap
        options={CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id] }))}
        value={category}
        onChange={(id) => setCategory(id as typeof category)}
      />
      {vatOn ? (
        <>
          <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Amount includes VAT</Text>
          <Field label="VAT amount" value={vatAmount} onChangeText={setVatAmount} keyboardType="decimal-pad" />
        </>
      ) : null}
      {needsEntertainmentNote(category) ? (
        <Field label="Who you were with" value={whoWith} onChangeText={setWhoWith} />
      ) : null}
      {SOFT_NOTE_CATEGORIES.includes(category) ? (
        <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.sans, lineHeight: 19 }}>
          {COPY.softCategory}
        </Text>
      ) : null}

      {poorPhoto ? <WarnBanner>{COPY.poorPhoto}</WarnBanner> : null}
      {duplicate ? <WarnBanner>{COPY.duplicate}</WarnBanner> : null}
      {dateDiffers ? (
        <WarnBanner>
          {COPY.slipDateDiff(extractedDate!)}
          <Text
            onPress={() => setUseSlipDate(true)}
            style={{ color: colors.stamp, fontWeight: '600', fontFamily: fonts.sans }}>
            {' '}
            Yes
          </Text>
        </WarnBanner>
      ) : null}

      <AdditionalInformation>
        <Field label="Vendor" value={vendor} onChangeText={(t) => void onVendor(t)} />
        {vendorHits.map((hit) => (
          <Pressable key={hit} onPress={() => setVendor(hit)}>
            <Text style={{ color: colors.stamp, fontFamily: fonts.sans }}>{hit}</Text>
          </Pressable>
        ))}
        {!needsEntertainmentNote(category) ? (
          <Field label="Who you were with" value={whoWith} onChangeText={setWhoWith} />
        ) : null}
        <Field label="Client / job" value={clientJob} onChangeText={setClientJob} />
        <Field label="Payment method" value={paymentMethod} onChangeText={setPaymentMethod} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.ink, fontFamily: fonts.sans }}>Billable</Text>
          <Switch value={billable} onValueChange={setBillable} />
        </View>
        <Field label="Split %" value={splitPercent} onChangeText={setSplitPercent} keyboardType="decimal-pad" />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        {snapshot?.user && secondPhotoAllowed(snapshot.user.plan) ? (
          <SecondaryButton
            label={photoUri2 ? 'Second photo attached' : 'Add second photo'}
            onPress={() =>
              void pickFromCamera().then((p) => {
                if (p) setPhotoUri2(p.uri);
              })
            }
          />
        ) : null}
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>Link to trip</Text>
        {(snapshot?.trips ?? []).slice(0, 8).map((t) => (
          <Pressable key={t.id} onPress={() => setLinkedTripId(t.id)}>
            <Text
              style={{
                color: linkedTripId === t.id ? colors.stamp : colors.ink,
                fontFamily: fonts.sans,
              }}>
              {t.date} · {t.fromPlace} to {t.toPlace}
            </Text>
          </Pressable>
        ))}
      </AdditionalInformation>

      <ErrorText>{error}</ErrorText>
      <PrimaryButton label={busy ? 'Saving…' : COPY.save} onPress={() => void save()} disabled={busy} />
      <SecondaryButton
        label={COPY.retake}
        onPress={() => {
          setPoorPhoto(false);
          router.replace('/capture');
        }}
      />
    </Screen>
  );
}
