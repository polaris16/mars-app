import { DarkTheme, DefaultTheme, Redirect, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { LucideProvider } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';

import SplashScreen from '@/components/splash/splash-screen';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { GluestackUIProvider } from '@/components/ui/gluestack/gluestack-ui-provider';
import { sessionRedirect } from '@/features/auth/onboarding-route';
import { RecordingSyncProvider } from '@/features/recorder/recording-sync';
import { AccessibilityProvider } from '@/hooks/use-accessibility';
import { AppThemeProvider, usePalette, useTheme } from '@/hooks/use-theme';
import { AuthProvider, useAuth } from '@/store/AuthContext';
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
          <StatusBar style="auto" />
          <RootNavigator />
        </RecordingSyncProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const palette = usePalette();
  const session = useAuth();
  const pathname = usePathname();
  const [launchedAtHome] = useState(pathname === '/');
  const [splashFinished, setSplashFinished] = useState(false);
  const finishSplash = useCallback(() => setSplashFinished(true), []);

  // 根导航始终挂载，在具体页面发起请求之前完成启动和会话分流。
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }}
      screenLayout={({ route, children }) => {
        if (launchedAtHome && (!splashFinished || !session.initialized)) {
          return <SplashScreen onFinish={finishSplash} />;
        }
        if (!session.initialized) return <ScreenLoading label="正在恢复登录状态" />;
        const destination = sessionRedirect(route.name, session);
        return destination ? <Redirect href={destination} /> : children;
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" />
    </Stack>
  );
}
