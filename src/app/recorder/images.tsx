import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { RecordingAttachments } from '@/components/recording-attachments';
import { SCREEN_BACKGROUND } from '@/constants/colors';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function RecordingImagesPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionIdParam = Array.isArray(params.sessionId) ? params.sessionId[0] : params.sessionId;
  const sessionId = sessionIdParam && /^\d+$/.test(sessionIdParam) ? sessionIdParam : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <GlassBackToolbar title="" onBack={() => router.back()} />
      </View>
      <View style={styles.body}>
        <RecordingAttachments sessionId={sessionId} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: SCREEN_BACKGROUND },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  body: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 12 },
});
