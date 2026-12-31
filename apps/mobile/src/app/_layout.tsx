import '@/i18n';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/lib/query-client';
import { useHome } from '@/stores/home-store';
import { color } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hydrate = useHome((s) => s.hydrate);
  const ready = useHome((s) => s.ready);
  const [fonts, fontError] = useFonts({
    Manrope_800ExtraBold,
    Manrope_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const shown = ready && (fonts || !!fontError);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  useEffect(() => {
    if (shown) void SplashScreen.hideAsync();
  }, [shown]);

  if (!shown) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.white } }}
        >
          <Stack.Screen name="location" options={{ presentation: 'modal' }} />
          <Stack.Screen name="swap/[slot]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="budget" options={{ presentation: 'modal' }} />
          <Stack.Screen name="cook/[slot]" options={{ gestureEnabled: false }} />
          <Stack.Screen name="all-set" options={{ gestureEnabled: false }} />
          <Stack.Screen name="legal/[page]" options={{ presentation: 'modal' }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
