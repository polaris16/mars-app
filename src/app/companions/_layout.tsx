import { Stack } from 'expo-router';

import { usePalette } from '@/hooks/use-theme';

export default function CompanionsLayout() {
  const palette = usePalette();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="booking/index" />
      <Stack.Screen name="booking/[id]" />
    </Stack>
  );

}
