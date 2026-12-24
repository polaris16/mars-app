import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { parseRecordingParams, type RecordingRouteParams } from '@/features/recorder/recording-model';
import { useRecordingQueue, useRecordingSnapshot } from '@/features/recorder/recording-sync';
import type { RecordingSessionProps } from '@/features/recorder/use-recording-session';
import { createStyles } from '@/hooks/use-theme';

type RecordingScreen = ComponentType<RecordingSessionProps>;

/** 录音页和它的录音列表页共用的入口：本地录音读完后，按路由参数打开同一个会话。 */
export function RecordingSessionRoute({ screen }: { screen: RecordingScreen }) {
  const queue = useRecordingQueue();
  if (!queue) return <ScreenLoading />;
  return <SessionRoute key={queue.ownerId} queue={queue} screen={screen} />;
}

function SessionRoute({ queue, screen: Screen }: Pick<RecordingSessionProps, 'queue'> & { screen: RecordingScreen }) {
  const snapshot = useRecordingSnapshot(queue);
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<RecordingRouteParams>();

  if (snapshot.loadError) {
    return (
      <SafeAreaView style={styles.screen}>
        <GlassBackToolbar onBack={() => router.back()} />
        <View style={styles.body}>
          <DarkButton label="重新读取本地录音" onPress={() => queue.wake()} />
        </View>
      </SafeAreaView>
    );
  }
  if (!snapshot.ready) return <ScreenLoading label="正在读取本地录音" />;

  const route = parseRecordingParams(params);
  // 只在切换路由会话时重置页面，首次上传拿到服务端 ID 时保留当前录音。
  const key = route.recordingId || route.localId || `new:${route.topicId ?? route.topic}`;
  return <Screen key={key} queue={queue} snapshot={snapshot} {...route} />;
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  body: { flex: 1, paddingHorizontal: 20, paddingBottom: 8 },
}));
