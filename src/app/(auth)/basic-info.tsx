import { router } from 'expo-router';

import BasicInfoScreen from '@/features/account/basic-info-screen';

export default function OnboardingBasicInfo() {
  return <BasicInfoScreen submitLabel="下一步" onSaved={() => router.push('/(auth)/interests')} />;
}
