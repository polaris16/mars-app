import { Stack } from 'expo-router';

import { usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/store/AuthContext';
import { CompanionSessionProvider } from '@/store/companion-session';

export default function CompanionsLayout() {
  const palette = usePalette();
  const { user } = useAuth();

  return (
    <CompanionSessionProvider key={user?.id ?? 'guest'}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }} />
    </CompanionSessionProvider>
  );
}
