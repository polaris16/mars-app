import type { RegistrationIdentity } from '@/types/user';

export type HomeRoute = '/junior' | '/enterprise' | '/(tabs)';

export function homeRouteFor(identity?: RegistrationIdentity): HomeRoute {
  if (identity === 'junior') return '/junior';
  if (identity === 'enterprise') return '/enterprise';
  return '/(tabs)';
}
