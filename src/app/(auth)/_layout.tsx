import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { usePalette } from '@/hooks/use-theme';

export default function AuthLayout() {
  const palette = usePalette();
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.screen },
        animation: 'slide_from_right',
      }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="basic-info" />
        <Stack.Screen name="interests" />
        <Stack.Screen name="role-select" />
      </Stack>
    </>
  );
}
