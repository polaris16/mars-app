import { router } from 'expo-router';

import BasicInfoScreen from '@/features/account/basic-info-screen';

export default function EditBasicInfo() {
  return <BasicInfoScreen onSaved={() => router.dismissTo('/(tabs)/profile')} />;
}
