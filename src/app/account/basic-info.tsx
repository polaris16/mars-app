import { router } from 'expo-router';

import BasicInfoScreen from '@/features/account/basic-info-screen';

export default function EditBasicInfo() {
  return <BasicInfoScreen submitLabel="确定" onSaved={() => router.dismissTo('/(tabs)/profile')} />;
}
