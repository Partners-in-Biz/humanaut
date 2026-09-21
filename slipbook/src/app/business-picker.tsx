import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { LedgerRow, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';

export default function BusinessPickerScreen() {
  const { snapshot, selectBusiness, refresh } = useApp();
  if (!snapshot?.user) return null;

  return (
    <Screen>
      <Title>{COPY.picker(snapshot.user.firstName)}</Title>
      {snapshot.businesses.map((biz) => (
        <LedgerRow
          key={biz.id}
          kicker={undefined}
          title={biz.name}
          meta={biz.tradingName ?? undefined}
          onPress={async () => {
            await selectBusiness(biz.id);
            await refresh();
            router.replace('/dashboard');
          }}
        />
      ))}
    </Screen>
  );
}
