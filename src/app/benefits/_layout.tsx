import { Stack } from 'expo-router';

import { usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/store/AuthContext';
import { BenefitsProvider } from '@/store/benefits';

export default function BenefitsLayout() {
  const palette = usePalette();
  const { user, token } = useAuth();
  const accountId = user ? `user-${user.id}` : 'guest';
  const authenticated = Boolean(token);

  return (
    <BenefitsProvider key={`${accountId}-${authenticated}`} accountId={accountId} authenticated={authenticated}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.screen } }} />
    </BenefitsProvider>
  );
}
