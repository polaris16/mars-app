import type { User, UserRole } from '@/types/user';
import { homeRouteFor } from '@/utils/home-route';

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

/** 根 Stack 的屏幕名相对最近的布局；error 没有子布局，因此叫 error/index。 */
export function sessionRedirect(screen: string, session: SessionSnapshot) {
  if (!session.initialized || screen === 'error/index') return null;
  const next = onboardingRoute(session);
  // 引导内可以返回上一步；完成后离开引导，其他已授权的深链不改写。
  if (screen === '(auth)') return next ? null : homeRouteFor();
  return next;
}
