
import { Redirect, Stack } from 'expo-router';
import { usePalette } from '@/hooks/use-theme';

export default function DebugLayout() {
  const palette = usePalette();
  if (!__DEV__) return <Redirect href="/(tabs)" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: palette.screen,
        },
      }}
    />
  );
}
