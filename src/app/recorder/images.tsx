import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { RecordingAttachments } from '@/components/recorder/recording-attachments';
import { createStyles } from '@/hooks/use-theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function RecordingImagesPage() {
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionIdParam = Array.isArray(params.sessionId) ? params.sessionId[0] : params.sessionId;
  const sessionId = sessionIdParam && /^\d+$/.test(sessionIdParam) ? sessionIdParam : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <GlassBackToolbar title="" onBack={() => router.back()} />
      </View>
      <View style={styles.body}>
        <RecordingAttachments sessionId={sessionId} />
      </View>
    </SafeAreaView>
  );
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  body: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 12 },
}));
