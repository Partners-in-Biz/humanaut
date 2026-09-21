import { Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { COPY } from '@/domain/copy';
import { Card, Screen, Title } from '@/components/ui';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function BusinessPickerScreen() {
  const { snapshot, selectBusiness, refresh } = useApp();
  if (!snapshot?.user) return null;

  return (
    <Screen>
      <Title>{COPY.picker(snapshot.user.firstName)}</Title>
      {snapshot.businesses.map((biz) => (
        <Pressable
          key={biz.id}
          onPress={async () => {
            await selectBusiness(biz.id);
            await refresh();
            router.replace('/dashboard');
          }}>
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.ink }}>{biz.name}</Text>
            {biz.tradingName ? <Text style={{ color: colors.muted }}>{biz.tradingName}</Text> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
