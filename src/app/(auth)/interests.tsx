import { router } from 'expo-router';

import InterestsScreen from '@/features/account/interests-screen';
import { useAuth } from '@/store/AuthContext';

export default function OnboardingInterests() {
  const { user, roles, currentRole } = useAuth();

  function continueOnboarding() {
    if (!user?.profileCompleted) router.replace('/(auth)/basic-info');
    else if (roles.length > 1 && !currentRole) router.push('/(auth)/role-select');
    // 引导完成时由根布局统一进入首页。
  }

  return (
    <InterestsScreen
      onBack={() => router.dismissTo('/(auth)/basic-info')}
      onSaved={continueOnboarding}
    />
  );
}
