import '@/global.css';

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DarkTheme, DefaultTheme, type Href, Stack, ThemeProvider, router } from 'expo-router';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { parseSisarasaDeepLink } from '@/lib/deep-link';

SplashScreen.preventAutoHideAsync();

function DeepLinkListener() {
  const { refreshUser } = useAuth();
  const lastHandledRef = useRef<string | null>(null);

  const handleDeepLink = useCallback(
    (rawUrl: string | null) => {
      if (!rawUrl || lastHandledRef.current === rawUrl) {
        return;
      }
      const target = parseSisarasaDeepLink(rawUrl);
      if (!target) {
        return;
      }

      lastHandledRef.current = rawUrl;
      setTimeout(() => {
        if (lastHandledRef.current === rawUrl) {
          lastHandledRef.current = null;
        }
      }, 1500);

      if (target.isPaymentCallback) {
        void WebBrowser.dismissBrowser().catch(() => {});
        void refreshUser();
      }

      if (target.replace) {
        router.replace(target.href as Href);
      } else {
        router.push(target.href as Href);
      }
    },
    [refreshUser],
  );

  useEffect(() => {
    void Linking.getInitialURL()
      .then((initialUrl) => {
        if (initialUrl) {
          handleDeepLink(initialUrl);
        }
      })
      .catch(() => {});

    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    return () => {
      subscription.remove();
    };
  }, [handleDeepLink]);

  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  const navigationTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: palette.primary,
      background: palette.background,
      card: palette.backgroundElement,
      text: palette.text,
      border: palette.border,
    },
  };

  return (
    <SafeAreaProvider>
      <GluestackUIProvider mode={isDark ? 'dark' : 'light'}>
        <AuthProvider>
          <DeepLinkListener />
          <ThemeProvider value={navigationTheme}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="(driver)" />
              <Stack.Screen name="login" />
              <Stack.Screen name="merchants/[id]" />
              <Stack.Screen name="checkout" />
              <Stack.Screen name="orders/[id]/index" />
              <Stack.Screen name="orders/[id]/claim" />
              <Stack.Screen name="orders/[id]/tracking" />
            </Stack>
          </ThemeProvider>
        </AuthProvider>
      </GluestackUIProvider>
    </SafeAreaProvider>
  );
}
