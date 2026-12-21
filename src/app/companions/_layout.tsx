import { Stack } from 'expo-router';

import { usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/store/AuthContext';
import { CompanionSessionProvider } from '@/store/companion-session';

export default function CompanionsLayout() {
  const palette = usePalette();
  const { user } = useAuth();

  const stack = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      {/* 预约演示使用本地伙伴和模拟时段，不能用正式接口的 partner_id 提交。 */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="booking/[id]" />
      </Stack.Protected>
    </Stack>
  );

  return __DEV__
    ? <CompanionSessionProvider key={user?.id ?? 'guest'}>{stack}</CompanionSessionProvider>
    : stack;
}
