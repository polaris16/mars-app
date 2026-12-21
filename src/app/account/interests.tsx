import { router } from 'expo-router';

import InterestsScreen from '@/features/account/interests-screen';

export default function EditInterests() {
  const returnToProfile = () => router.dismissTo('/(tabs)/profile');
  return <InterestsScreen onBack={returnToProfile} onSaved={returnToProfile} />;
}
