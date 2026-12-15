
import { Stack } from 'expo-router';
import { usePalette } from '@/hooks/use-theme';

export default function DebugLayout() {
  const palette = usePalette();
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
