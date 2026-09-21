import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '@/global.css';
import { AppProvider } from '@/session/AppProvider';
import { ToastHost } from '@/components/forms';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.blotter },
          animation: 'slide_from_right',
        }}
      />
      <ToastHost />
    </AppProvider>
  );
}
