import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { onboardingRoute } from '@/features/auth/onboarding-route';
import SplashScreen from '@/components/splash/splash-screen';
import { useAuth } from '@/store/AuthContext';
import { homeRouteFor } from '@/utils/home-route';

export default function Index() {
  const [splashFinished, setSplashFinished] = useState(false);
  const finishSplash = useCallback(() => setSplashFinished(true), []);
  const { initialized, token, user, roles, currentRole } = useAuth();
  const destination = onboardingRoute({ initialized, token, user, roles, currentRole });

  useEffect(() => {
    if (!splashFinished || !initialized) return;
    router.replace(destination ?? homeRouteFor());
  }, [splashFinished, initialized, destination]);

  return (
    <SplashScreen
      onFinish={finishSplash}
    />
  );
}
