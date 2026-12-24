import { useRouter } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';

import { RecordingCard } from '@/components/recorder/recording-card';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { RecordingSessionRoute } from '@/components/recorder/recording-session-route';
import { RecordingSyncNotice } from '@/components/recorder/recording-sync-notice';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Typography } from '@/constants/typography';
import { useRecordingActions } from '@/features/recorder/use-recording-actions';
import { useRecordingSession, type RecordingSessionProps } from '@/features/recorder/use-recording-session';
import { createStyles } from '@/hooks/use-theme';

/** 从录音页右上角进入，展示这个录音页里的全部录音。 */
export default function SessionRecordingsPage() {
  return <RecordingSessionRoute screen={SessionRecordings} />;
}

function SessionRecordings(props: RecordingSessionProps) {
  const { queue, snapshot, topic } = props;
  const session = useRecordingSession(props);
  const { recordings, sessionId, loading, loadFailed, refresh } = session;
  const actions = useRecordingActions(queue, session);
  const styles = useStyles();
  const router = useRouter();
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ contentGutter: 20, hasDock: false });
  // 没能读到云端录音时只显示上方的提示，不能说「暂无录音」。
  const cloudUnavailable = loadFailed || (sessionId != null && (snapshot.offline || snapshot.needsLogin));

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
        <View style={styles.heading}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>{topic}</Text>
          <RecordingSyncNotice snapshot={snapshot} loadFailed={loadFailed} onRetry={() => void refresh()} />
        </View>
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
        ) : loading ? (
          <ScreenLoading label="正在加载录音记录" />
        ) : !cloudUnavailable && (
          <RecordingEmptyState icon={Mic} />
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  heading: { gap: 6, marginBottom: 16 },
  title: { ...Typography.headline, color: palette.foreground },
  cardList: { gap: 12 },
}));
