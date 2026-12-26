import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { RecordingCard } from '@/components/recorder/recording-card';
import { RecordingSessionRoute } from '@/components/recorder/recording-session-route';
import { RecordingSyncNotice } from '@/components/recorder/recording-sync-notice';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { useRecordingActions } from '@/features/recorder/use-recording-actions';
import { useRecordingSession, type RecordingSessionProps } from '@/features/recorder/use-recording-session';
import { createStyles } from '@/hooks/use-theme';

/** 从录音页右上角进入，展示这个录音页里的全部录音。 */
export default function SessionRecordingsPage() {
  return <RecordingSessionRoute screen={SessionRecordings} />;
}

function SessionRecordings(props: RecordingSessionProps) {
  const { queue, snapshot } = props;
  const session = useRecordingSession(props);
  const { recordings, loading, loadFailed, refresh } = session;
  const actions = useRecordingActions(queue, session);
  const styles = useStyles();
  const router = useRouter();
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ contentGutter: 20, hasDock: false });

  return (
    <View style={styles.screen}>
      <FloatingHeader onBack={() => router.back()} onHeightChange={setHeaderHeight} />
      <ScrollView
        style={styles.fill}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, contentPadding]}
      >
        <RecordingSyncNotice snapshot={snapshot} loadFailed={loadFailed} onRetry={() => void refresh()} />
        {recordings.length > 0 ? (
          <View style={styles.cardList}>
            {recordings.map((item, index) => {
              const title = `录音 ${recordings.length - index}`;
              return (
                <RecordingCard
                  key={item.local_id}
                  item={item}
                  title={title}
                  playing={actions.playingId === item.local_id}
                  deleting={actions.deletingIds.has(item.local_id)}
                  onPlay={() => actions.togglePlayback(item)}
                  onShare={() => void actions.share(item)}
                  onDelete={() => actions.confirmRemove(item, title)}
                  onRetry={() => actions.retry(item)}
                />
              );
            })}
          </View>
        ) : loading && (
          <ScreenLoading label="正在加载录音记录" />
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  fill: { flex: 1 },
  // 同步提示不显示时不占位，间距也随之消失。
  content: { flexGrow: 1, gap: 16 },
  cardList: { gap: 12 },
}));
