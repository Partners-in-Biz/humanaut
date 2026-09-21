import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { AdditionalInformation, DisclaimerBox } from '@/components/forms';
import { ErrorText, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import type { VatStatus } from '@/domain/vat';
import { colors } from '@/theme';
import { AppError } from '@/services/logbook';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const VAT: { id: VatStatus; label: string }[] = [
  { id: 'none', label: 'Not registered' },
  { id: 'voluntary', label: 'Voluntarily registered' },
  { id: 'compulsory', label: 'Compulsorily registered' },
];

export default function BusinessCreateScreen() {
  const { book, snapshot, selectBusiness, refresh } = useApp();
  const [name, setName] = useState('');
  const [fy, setFy] = useState(2);
  const [vatStatus, setVatStatus] = useState<VatStatus>('none');
  const [vatNumber, setVatNumber] = useState('');
  const [tradingName, setTradingName] = useState('');
  const [accountantEmail, setAccountantEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!book || !snapshot?.user) return;
    setBusy(true);
    setError(null);
    try {
      const biz = await book.createBusiness(snapshot.user.id, {
        name,
        fyEndMonth: fy,
        vatStatus,
        vatNumber,
        tradingName,
        accountantEmail,
        notes,
      });
      await selectBusiness(biz.id);
      await refresh();
      router.replace('/dashboard');
    } catch (e) {
      if (e instanceof AppError && e.code.startsWith('paywall')) {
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
      <Title>Your business</Title>
      <Field label="Business name" value={name} onChangeText={setName} />
      <Text style={{ color: colors.muted, fontWeight: '600' }}>Financial year-end month</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {MONTHS.map((label, idx) => (
          <Pressable
            key={label}
            onPress={() => setFy(idx + 1)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 10,
              borderRadius: 8,
              backgroundColor: fy === idx + 1 ? colors.forest : colors.chip,
            }}>
            <Text style={{ color: fy === idx + 1 ? colors.white : colors.ink, fontSize: 13 }}>{label.slice(0, 3)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: colors.muted, fontWeight: '600' }}>VAT status</Text>
      {VAT.map((opt) => (
        <Pressable key={opt.id} onPress={() => setVatStatus(opt.id)}>
          <Text style={{ color: vatStatus === opt.id ? colors.forest : colors.ink, fontSize: 16 }}>
            {vatStatus === opt.id ? '● ' : '○ '}
            {opt.label}
          </Text>
        </Pressable>
      ))}
      {vatStatus !== 'none' ? (
        <Field label="VAT number" value={vatNumber} onChangeText={setVatNumber} autoCapitalize="characters" />
      ) : null}
      <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19 }}>{COPY.vatHelp}</Text>
      <AdditionalInformation>
        <Field label="Trading name" value={tradingName} onChangeText={setTradingName} />
        <Field
          label="Accountant email"
          value={accountantEmail}
          onChangeText={setAccountantEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      </AdditionalInformation>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton label={busy ? 'Saving…' : 'Save'} onPress={() => void save()} disabled={busy} />
      <DisclaimerBox />
    </Screen>
  );
}
