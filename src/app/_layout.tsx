import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { LucideProvider } from 'lucide-react-native';
import { useEffect } from 'react';

import { SessionGate } from '@/features/auth/session-gate';
import { RecordingSyncProvider } from '@/features/recorder/recording-sync';
import { AuthProvider } from '@/store/AuthContext';
import { GluestackUIProvider } from '@/components/ui/gluestack/gluestack-ui-provider';
import { AccessibilityProvider } from '@/hooks/use-accessibility';
import { AppThemeProvider, useTheme } from '@/hooks/use-theme';
import '@/global.css';

export default function RootLayout() {
  return (
    <LucideProvider strokeWidth={2}>
      <GluestackUIProvider mode="system">
        <AccessibilityProvider>
          <AppThemeProvider>
            <ThemedApp />
          </AppThemeProvider>
        </AccessibilityProvider>
      </GluestackUIProvider>
    </LucideProvider>
  );
}

/** Everything below follows the system appearance through `useTheme()`. */
function ThemedApp() {
  const { scheme, palette } = useTheme();
  const baseTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: palette.screen,
      card: palette.surface,
      text: palette.foreground,
      border: palette.border,
      primary: palette.accent,
    },
  };

  // The native root view shows through during transitions and keyboard animations.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.screen).catch(() => {});
  }, [palette.screen]);

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthProvider>
        <RecordingSyncProvider>
          <SessionGate />
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
          </Stack>
        </RecordingSyncProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
