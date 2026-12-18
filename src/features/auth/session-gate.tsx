import { router, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { onboardingRoute } from '@/features/auth/onboarding-route';
import { homeRouteFor } from '@/utils/home-route';
import { useAuth } from '@/store/AuthContext';

const PUBLIC_ROOTS = new Set(['index', 'error']);

/** Sends unfinished sessions to onboarding, and finished sessions out of the onboarding stack. */
export function SessionGate() {
  const { initialized, token, user, roles, currentRole } = useAuth();
  const segments = useSegments();
  const root = segments[0];
  const destination = onboardingRoute({ initialized, token, user, roles, currentRole });

  useEffect(() => {
    if (!initialized || root == null || PUBLIC_ROOTS.has(root)) return;
    if (destination && root !== '(auth)') {
      router.replace(destination);
      return;
    }
    if (!destination && root === '(auth)') {
      router.replace(homeRouteFor());
    }
  }, [initialized, destination, root]);

  return null;
}
