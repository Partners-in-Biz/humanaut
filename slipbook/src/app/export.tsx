import { useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { dateInRange } from '@/domain/periods';
import { Body, ErrorText, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { DisclaimerBox } from '@/components/forms';
import { AppError } from '@/services/logbook';
import { assertExportAllowed, buildExcelPack, buildPdfHtml, previewPack } from '@/services/exports';
import { shareExcel, sharePdf } from '@/services/shareFiles';
import { useApp } from '@/session/AppProvider';
import { colors, fonts } from '@/theme';

export default function ExportScreen() {
  const { snapshot, book, rangeFor, period, setPeriod, refresh, showToast } = useApp();
  const [excel, setExcel] = useState(true);
  const [pdf, setPdf] = useState(false);
  const [seal, setSeal] = useState(false);
  const [includeImages, setIncludeImages] = useState(false);
  const [accountantLink, setAccountantLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const range = rangeFor();

  const preview = useMemo(() => {
    if (!snapshot) return null;
    const expenses = snapshot.expenses.filter((e) => dateInRange(e.date, range));
    const trips = snapshot.trips.filter((t) => dateInRange(t.date, range));
    return previewPack(expenses, trips, snapshot.assets);
  }, [snapshot, range]);

  async function generate() {
    if (!snapshot?.user || !snapshot.business || !book) return;
    setBusy(true);
    setError(null);
    try {
      assertExportAllowed(snapshot.user, range);
      const expenses = snapshot.expenses.filter((e) => dateInRange(e.date, range));
      const trips = snapshot.trips.filter((t) => dateInRange(t.date, range));
      const existingSeal = await book.getSeal(snapshot.business.id, range);
      const marked = seal
        ? existingSeal ?? (await book.sealPeriod(snapshot.business.id, range))
        : existingSeal;
      const pack = buildExcelPack({
        user: snapshot.user,
        business: snapshot.business,
        range,
        expenses,
        trips,
        vehicles: snapshot.vehicles,
        assets: snapshot.assets,
        homeOffice: snapshot.homeOffice,
        changeRequests: await book.listChangeRequests(snapshot.business.id),
        seal: marked,
      });
      if (excel) await shareExcel(pack, `SlipBook-${snapshot.business.name}-${range.start}.xlsx`);
      if (pdf) {
        await sharePdf(
          buildPdfHtml({
            user: snapshot.user,
            business: snapshot.business,
            range,
            expenses,
            trips,
            seal: marked,
            vehicles: snapshot.vehicles,
          }),
        );
      }
      if (includeImages && snapshot.user.plan !== 'paid') {
        router.push('/paywall');
        return;
      }
      if (accountantLink && snapshot.user.plan === 'paid') {
        showToast('Accountant link is ready for this device pack.');
      }
      await refresh();
      showToast('Pack generated');
    } catch (e) {
      if (e instanceof AppError && e.code === 'paywall_export') router.push('/paywall');
      else setError(e instanceof Error ? e.message : 'Could not export.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen businessName={snapshot?.business?.name}>
      <Title>Export</Title>
      <Body>
        Period: {range.start} to {range.end} ({period.replace('_', ' ')})
      </Body>
      {preview ? <Body>{preview.line}</Body> : null}
      <Row label="Excel" value={excel} onChange={setExcel} />
      <Row label="PDF" value={pdf} onChange={setPdf} />
      <Row label="Mark sent to accountant (seals this period)" value={seal} onChange={setSeal} />
      {snapshot?.user.plan === 'paid' ? (
        <>
          <Row label="Include image folder" value={includeImages} onChange={setIncludeImages} />
          <Row label="Create accountant link" value={accountantLink} onChange={setAccountantLink} />
        </>
      ) : (
        <Text style={{ color: colors.muted, fontFamily: fonts.sans }}>{COPY.paywallYear}</Text>
      )}
      <ErrorText>{error}</ErrorText>
      <PrimaryButton label={busy ? 'Generating…' : 'Generate'} onPress={() => void generate()} disabled={busy} />
      <SecondaryButton
        label="This month"
        onPress={() => {
          setPeriod('this_month');
          router.back();
        }}
      />
      <DisclaimerBox />
    </Screen>
  );
}

function Row({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ flex: 1, color: colors.ink, paddingRight: 12, fontFamily: fonts.sans, fontSize: 16 }}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}
