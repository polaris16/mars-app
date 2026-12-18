import type { User, UserRole } from '@/types/user';

export type SessionSnapshot = {
  initialized: boolean;
  token: string | null;
  user: User | null;
  roles: UserRole[];
  currentRole: UserRole | null;
};

export type OnboardingRoute =
  | '/(auth)/login'
  | '/(auth)/basic-info'
  | '/(auth)/interests'
  | '/(auth)/role-select';

/** Where a session still needs to go before it can use the app. `null` means the home shell. */
export function onboardingRoute(session: SessionSnapshot): OnboardingRoute | null {
  if (!session.initialized) return null;
  if (!session.token || !session.user) return '/(auth)/login';
  if (!session.user.profileCompleted) return '/(auth)/basic-info';
  if (!session.user.interestsCompleted) return '/(auth)/interests';
  if (session.roles.length > 1 && !session.currentRole) return '/(auth)/role-select';
  return null;
}
