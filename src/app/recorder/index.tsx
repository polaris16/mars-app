import { useFocusEffect, usePreventRemove, useRouter, type Href } from 'expo-router';
import { Ellipsis, Images, ListMusic, Mic } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecordingEchoText } from '@/components/recorder/recording-echo-text';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { RecordingPanel } from '@/components/recorder/recording-panel';
import { RecordingSessionRoute } from '@/components/recorder/recording-session-route';
import { RecordingSyncDot } from '@/components/recorder/recording-sync-dot';
import { RecordingSyncNotice } from '@/components/recorder/recording-sync-notice';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/common/action-menu';
import { FLOATING_HEADER_MIN_HEIGHT, FloatingHeader } from '@/components/ui/common/floating-layout';
import { GlassPressable, GlassToolbar } from '@/components/ui/common/glass-surface';
import { DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { formatNoteDate, recordingHistoryParams } from '@/features/recorder/recording-model';
import { useRecordingCapture } from '@/features/recorder/use-recording-capture';
import { useRecordingSession, type RecordingSessionProps } from '@/features/recorder/use-recording-session';
import { createStyles, usePalette } from '@/hooks/use-theme';
const SESSION_ACTIONS: ActionMenuItem[] = [
  { id: 'under-construction', title: '建设中', systemImage: 'hammer' },
];

/** 录音按时同步完成后显示在页面中间的回显文字，接入真实内容前先用占位文字。 */
const MOCK_ECHO_TEXT = 'AI Reply: xxxxxxxxxxxxxxxx';
/** 录音完成后超过这个时间还没同步完，就不再等，改为显示「继续」。 */
const SYNC_WAIT_MS = 5000;

export default function RecordingPage() {
  return <RecordingSessionRoute screen={RecordingSession} />;
}

function RecordingSession(props: RecordingSessionProps) {
  const { queue, snapshot, topic, topicId } = props;
  const { recordings, sessionId, localSessionId, noteCreatedAt, loading, loadFailed, refresh } = useRecordingSession(props);
  const capture = useRecordingCapture({ queue, sessionId, localSessionId, topicId, topic });
  const { visible, close, savedId } = capture;
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [recordingControlsHeight, setRecordingControlsHeight] = useState(160);
  const noteDate = noteCreatedAt ? formatNoteDate(noteCreatedAt) : null;
  const recordingCount = recordings.length;

  // 只看刚录完的这一段：待同步的条目都带 uploadStatus，同步完成后才没有。这段录音被删除后什么都不显示。
  const saved = recordings.find(item => item.local_id === savedId);
  const syncing = Boolean(saved?.uploadStatus);
  // paused 是登录过期，重新登录前不会再同步，也算失败。
  const failed = saved?.uploadStatus === 'failed' || saved?.uploadStatus === 'paused';
  const [gaveUpId, setGaveUpId] = useState<string | null>(null);
  useEffect(() => {
    if (!syncing) return;
    const timeout = setTimeout(() => setGaveUpId(savedId), failed ? 0 : SYNC_WAIT_MS);
    return () => clearTimeout(timeout);
  }, [savedId, syncing, failed]);
  // 按时同步完就显示回显；失败或超时后一直显示「继续」，之后同步完成也不替换。
  const echoText = saved && (gaveUpId === savedId ? '继续' : syncing ? null : MOCK_ECHO_TEXT);
  // 从点「停止」到出结果之前，一直闪圆点。
  const waiting = capture.phase === 'stopping' || Boolean(saved && !echoText);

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

  function openPage(href: Href) {
    if (capture.inProgress) {
      Alert.alert('提示', '请先结束当前录音。');
      return;
    }
    router.push(href);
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
                accessibilityLabel={recordingCount > 0 ? `录音列表，${recordingCount} 段录音` : '录音列表'}
                onPress={() => openPage({
                  pathname: '/recorder/recordings',
                  params: recordingHistoryParams({ title: topic, topicId, sessionId, localSessionId }),
                })}
                style={({ pressed }) => [styles.recordingsButton, pressed && styles.toolbarButtonPressed]}
              >
                <ListMusic size={24} color={palette.foreground} strokeWidth={2} accessible={false} />
                {recordingCount > 0 && (
                  <View style={styles.countBadge}>
                    <Text dynamicTypeRamp="caption1" style={styles.countLabel}>{recordingCount > 99 ? '99+' : recordingCount}</Text>
                  </View>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="图片"
                onPress={() => openPage({
                  pathname: '/recorder/images',
                  params: sessionId ? { sessionId: String(sessionId) } : {},
                })}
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
            styles.content,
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
            <RecordingSyncNotice snapshot={snapshot} loadFailed={loadFailed} onRetry={() => void refresh()} />
          </View>
          {recordingCount === 0 && !loading && !waiting && (
            <RecordingEmptyState icon={Mic} description="点按下方麦克风开始录音" />
          )}
          {waiting && (
            <View style={styles.echo}>
              <RecordingSyncDot />
            </View>
          )}
          {/* 录满上限时面板还开着，等它收起再开始打字。 */}
          {echoText && !visible && (
            <View style={styles.echo}>
              <RecordingEchoText text={echoText} />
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
  disabledFade: { opacity: DISABLED_OPACITY },
  toolbar: { columnGap: 8 },
  toolbarButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  toolbarButtonPressed: { backgroundColor: palette.pressedOverlay },
  // 角标占布局宽度：数字变长或系统字号放大时按钮随之变宽，不会压住旁边的图标。
  recordingsButton: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, borderRadius: 22 },
  countBadge: {
    alignSelf: 'flex-start',
    minWidth: 18,
    marginTop: 1,
    marginLeft: -8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    alignItems: 'center',
    borderRadius: 9999,
    backgroundColor: palette.destructive,
  },
  countLabel: { ...Typography.caption1Emphasized, color: palette.primaryForeground },
  noteHeading: { gap: 6, paddingTop: 4, paddingBottom: 20 },
  noteTitle: { ...Typography.largeTitle, color: palette.foreground },
  noteDate: { ...Typography.footnote, color: palette.mutedForeground },
  content: { flexGrow: 1 },
  // 短文字居中；长文字占满宽度后左对齐。
  echo: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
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
