import { router } from 'expo-router';

import BasicInfoScreen from '@/features/account/basic-info-screen';

export default function OnboardingBasicInfo() {
  return <BasicInfoScreen onSaved={() => router.push('/(auth)/interests')} />;
}
