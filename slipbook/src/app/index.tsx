import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useApp } from '@/session/AppProvider';
import { colors } from '@/theme';

export default function Index() {
  const { ready, authed, locked, snapshot } = useApp();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blotter }}>
        <ActivityIndicator color={colors.paper} />
      </View>
    );
  }
  if (!authed) return <Redirect href="/sign-in" />;
  if (locked) return <Redirect href="/lock" />;
  if (!snapshot?.business) return <Redirect href="/business-create" />;
  return <Redirect href="/dashboard" />;
}
