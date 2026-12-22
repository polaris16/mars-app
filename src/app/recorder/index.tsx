import { useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { Ellipsis, Images, Mic } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecordingCard } from '@/components/recorder/recording-card';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { RecordingPanel } from '@/components/recorder/recording-panel';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/common/action-menu';
import { DarkButton } from '@/components/ui/common/dark-button';
import { FLOATING_HEADER_MIN_HEIGHT, FloatingHeader } from '@/components/ui/common/floating-layout';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassPressable, GlassToolbar } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { formatNoteDate, parseRecordingParams, type RecordingRouteParams } from '@/features/recorder/recording-model';
import { useRecordingQueue, useRecordingSnapshot } from '@/features/recorder/recording-sync';
import { useRecordingActions } from '@/features/recorder/use-recording-actions';
import { useRecordingCapture } from '@/features/recorder/use-recording-capture';
import { useRecordingSession, type RecordingSessionProps } from '@/features/recorder/use-recording-session';
import { createStyles, usePalette } from '@/hooks/use-theme';

const SESSION_ACTIONS: ActionMenuItem[] = [
  { id: 'under-construction', title: '建设中', systemImage: 'hammer' },
];

export default function RecordingPage() {
  const queue = useRecordingQueue();
  if (!queue) return <ScreenLoading />;
  return <RecordingRoute key={queue.ownerId} queue={queue} />;
}

function RecordingRoute({ queue }: Pick<RecordingSessionProps, 'queue'>) {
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
  return <RecordingSession key={key} queue={queue} snapshot={snapshot} {...route} />;
}

function RecordingSession(props: RecordingSessionProps) {
  const { queue, snapshot, topic, topicId } = props;
  const session = useRecordingSession(props);
  const { recordings, sessionId, localSessionId, noteCreatedAt, loading, loadFailed, refresh } = session;
  const actions = useRecordingActions(queue, session);
  const capture = useRecordingCapture({ queue, sessionId, localSessionId, topicId, topic, stopPlayback: actions.stopPlayback });
  const { visible, close } = capture;
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [recordingControlsHeight, setRecordingControlsHeight] = useState(160);
  const noteDate = noteCreatedAt ? formatNoteDate(noteCreatedAt) : null;

  // 返回先处理面板，不重放离开录音页的导航操作。
  usePreventRemove(capture.phase !== 'idle', close);
  useFocusEffect(useCallback(() => {
    // Android 从深链直接打开时可能没有可退回的路由。
    if (Platform.OS !== 'android' || !visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [visible, close]));

  function openImages() {
    if (capture.inProgress) {
      Alert.alert('提示', '请先结束当前录音。');
      return;
    }
    router.push({
      pathname: '/recorder/images',
      params: sessionId ? { sessionId: String(sessionId) } : {},
    });
  }

  return (
    <View style={styles.screen}>
      <View
        style={styles.screen}
        pointerEvents={visible ? 'none' : 'auto'}
        accessibilityElementsHidden={visible}
        importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'}
      >
        <FloatingHeader
          onBack={() => router.back()}
          onHeightChange={setHeaderHeight}
          right={
            <GlassToolbar accessibilityLabel="录音工具栏" style={styles.toolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="图片"
                onPress={openImages}
                style={({ pressed }) => [styles.toolbarButton, pressed && styles.toolbarButtonPressed]}
              >
                <Images size={24} color={palette.foreground} strokeWidth={2} accessible={false} />
              </Pressable>
              <ActionMenu
                actions={SESSION_ACTIONS}
                onSelect={() => Alert.alert('建设中', '更多操作功能正在开发中。')}
                disabled={capture.inProgress}
                accessibilityLabel="更多操作"
                style={[styles.toolbarButton, capture.inProgress && styles.disabledFade]}
              >
                <Ellipsis size={24} color={palette.foreground} strokeWidth={2} accessible={false} />
              </ActionMenu>
            </GlassToolbar>
          }
        />

        <ScrollView
          style={styles.fill}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: insets.top + headerHeight,
              paddingBottom: insets.bottom + recordingControlsHeight + 24,
              paddingLeft: 20 + insets.left,
              paddingRight: 20 + insets.right,
            },
          ]}
        >
          <View style={styles.noteHeading}>
            <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.noteTitle}>{topic}</Text>
            {noteDate && <Text dynamicTypeRamp="footnote" style={styles.noteDate}>{noteDate}</Text>}
            {snapshot.needsLogin ? (
              <Text dynamicTypeRamp="footnote" style={styles.syncError}>登录已过期，请重新登录后继续同步。</Text>
            ) : snapshot.offline ? (
              <Text dynamicTypeRamp="footnote" style={styles.metaText}>当前离线，录音会保存在本机，联网后自动同步。</Text>
            ) : loadFailed && (
              <Button variant="link" size="sm" onPress={() => void refresh()} style={styles.retry}>
                <ButtonText style={styles.retryText}>未能加载云端录音，点按重试</ButtonText>
              </Button>
            )}
          </View>
          {recordings.length === 0 ? (
            loading ? (
              <ScreenLoading label="正在加载录音记录" />
            ) : (
              <RecordingEmptyState icon={Mic} description="点按下方麦克风开始录音" />
            )
          ) : (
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
          )}
        </ScrollView>

        <View
          pointerEvents="box-none"
          onLayout={event => setRecordingControlsHeight(event.nativeEvent.layout.height)}
          style={[styles.controls, { bottom: insets.bottom + 8, left: 20 + insets.left, right: 20 + insets.right }]}
        >
          <View pointerEvents="box-none" style={styles.recordSlot}>
            <GlassPressable
              tone="dark"
              onPress={capture.start}
              disabled={capture.inProgress}
              accessibilityLabel="开始录音"
              surfaceStyle={styles.recordButton}
            >
              <Mic size={34} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
            </GlassPressable>
          </View>
        </View>
      </View>

      <RecordingPanel
        visible={visible}
        phase={capture.phase}
        isRecording={capture.isRecording}
        saveError={capture.saveError}
        seconds={capture.seconds}
        onStop={capture.stop}
        onClose={close}
        onContinue={capture.start}
      />
    </View>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.screen },
  syncError: { ...Typography.footnote, color: palette.destructive, marginTop: 6 },
  retry: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  retryText: { color: palette.selection, textAlign: 'left' },
  metaText: { ...Typography.footnote, color: palette.mutedForeground },
  disabledFade: { opacity: DISABLED_OPACITY },
  toolbar: { columnGap: 8 },
  toolbarButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  toolbarButtonPressed: { backgroundColor: palette.pressedOverlay },
  body: { flex: 1, paddingHorizontal: 20, paddingBottom: 8 },
  noteHeading: { gap: 6, paddingTop: 4, paddingBottom: 20 },
  noteTitle: { ...Typography.largeTitle, color: palette.foreground },
  noteDate: { ...Typography.footnote, color: palette.mutedForeground },
  listContent: { flexGrow: 1 },
  cardList: { gap: 12 },
  controls: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 16,
    paddingTop: 12,
  },
  recordSlot: { height: 96, width: '100%', alignItems: 'center', justifyContent: 'center' },
  recordButton: { height: 80, width: 80, alignItems: 'center', justifyContent: 'center', borderRadius: 40 },
}));
