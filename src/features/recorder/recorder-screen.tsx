import { FLOATING_HEADER_MIN_HEIGHT, FloatingHeader } from '@/components/recorder/floating-header';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/common/action-menu';
import { BottomSheet, BottomSheetScrollView } from '@/components/ui/common/bottom-sheet';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassPressable, GlassToolbar } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingDraft } from '@/services/recording-task';
import { deleteRecordingFragment } from '@/services/recordingService';
import type { RecordingItem } from '@/types/recording';
import { confirmDiscard } from '@/utils/confirm-discard';
import { Ellipsis, Images, Mic, Pause, Play, Square } from 'lucide-react-native';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  formatNoteDate,
  formatRecordingTitle,
  formatTime,
  fragmentSyncStatus,
  LIMIT_WARNING_SECONDS,
  MAX_RECORDING_DURATION_MS,
  RECORDING_SAMPLE_RATE_HZ,
  recordingSaveErrorMessage,
  REST_WAVE,
} from '@/features/recorder/recording-model';
import { startRecordingPlayback } from '@/features/recorder/recording-playback';
import { useRecordingQueue, useRecordingSnapshot } from '@/features/recorder/recording-sync';
import { useRecordingSession, type RecordingSessionProps } from '@/features/recorder/use-recording-session';

// =====================================================
// 波形组件
// =====================================================

/** Same two blues as the home hero waveform: the middle third is emphasized. */
function Waveform({ data, barWidth = 2 }: { data: number[]; barWidth?: number }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View style={styles.waveform}>
      {data.map((height, index) => {
        const emphasized = index >= data.length / 3 && index < (data.length * 2) / 3;
        return (
          <View
            key={index}
            style={[
              styles.waveformBar,
              { width: barWidth, height, backgroundColor: emphasized ? palette.accent : palette.accentMuted },
            ]}
          />
        );
      })}
    </View>
  );
}

// =====================================================
// 已完成录音卡片
// =====================================================

const SHARE_ACTION: ActionMenuItem = { id: 'share', title: '分享', systemImage: 'square.and.arrow.up' };
const DELETE_ACTION: ActionMenuItem = { id: 'delete', title: '删除', systemImage: 'trash', destructive: true };
const RETRY_ACTION: ActionMenuItem = { id: 'retry', title: '重新同步', systemImage: 'arrow.clockwise' };
const SESSION_ACTIONS: ActionMenuItem[] = [
  { id: 'under-construction', title: '建设中', systemImage: 'hammer' },
];
const STATUS_LABELS = { uploading: '同步中', waiting: '待同步', paused: '同步暂停', failed: '同步失败' } as const;
type StatusTone = keyof typeof STATUS_LABELS | 'deleting';

function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  const styles = useStyles();
  const badgeToneStyle = tone === 'uploading'
    ? styles.statusBadgeSyncing
    : tone === 'failed'
      ? styles.statusBadgeFailed
      : tone === 'deleting'
        ? styles.statusBadgeDeleting
        : styles.statusBadgePending;
  const labelToneStyle = tone === 'uploading'
    ? styles.statusLabelSyncing
    : tone === 'failed' || tone === 'deleting'
      ? styles.statusLabelDanger
      : styles.statusLabelPending;

  return (
    <View style={[styles.statusBadge, badgeToneStyle]}>
      <Text dynamicTypeRamp="caption1" style={[styles.statusBadgeLabel, labelToneStyle]}>{label}</Text>
    </View>
  );
}

function RecordingCard({
  item,
  title,
  onPlay,
  onShare,
  onDelete,
  onRetry,
  playing,
  deleting,
}: {
  item: RecordingItem;
  title: string;
  onPlay: () => void;
  onShare: () => void;
  onDelete: () => void;
  onRetry: () => void;
  playing: boolean;
  deleting: boolean;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const status = fragmentSyncStatus(item);
  const actions = [SHARE_ACTION];
  if (!item.uploadStatus && status !== 'uploading') actions.push(DELETE_ACTION);
  if (item.uploadStatus === 'failed' || item.uploadStatus === 'waiting') actions.unshift(RETRY_ACTION);
  return (
    <View style={styles.card}>
      {/* 标题区域 */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeading}>
          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="headline" style={styles.cardTitle}>
              {title}
            </Text>

            {status && <StatusBadge tone={status} label={STATUS_LABELS[status]} />}
            {deleting && <StatusBadge tone="deleting" label="删除中…" />}
          </View>

          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="footnote" style={styles.metaText}>
              {item.time}
            </Text>

            <Text dynamicTypeRamp="footnote" style={styles.metaText}>•</Text>

            <Text dynamicTypeRamp="footnote" style={styles.metaDuration}>
              {item.duration}
            </Text>
          </View>
        </View>

        <ActionMenu
          title={title}
          actions={actions}
          onSelect={id => id === DELETE_ACTION.id ? onDelete() : id === RETRY_ACTION.id ? onRetry() : onShare()}
          disabled={deleting}
          accessibilityLabel={`${title}的更多操作`}
          style={[styles.moreButton, deleting && styles.disabledFade]}
        >
          <Ellipsis
            size={20}
            color={palette.subtleForeground}
            strokeWidth={2}
            accessible={false}
          />
        </ActionMenu>
      </View>

      {item.uploadError && (
        <Text dynamicTypeRamp="footnote" style={styles.syncError}>{item.uploadError}</Text>
      )}

      {/* 播放区域 */}
      <View style={styles.playbackRow}>
        <Pressable
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityLabel={playing ? '暂停播放' : '播放录音'}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressedFade]}
        >
          {playing ? (
            <Pause
              size={17}
              color={palette.subtleForeground}
              fill={palette.subtleForeground}
              strokeWidth={2}
              accessible={false}
            />
          ) : (
            <Play
              size={17}
              color={palette.subtleForeground}
              fill={palette.subtleForeground}
              strokeWidth={2}
              accessible={false}
            />
          )}
        </Pressable>

        <View style={styles.cardWaveform}>
          <Waveform data={item.waveform} />
        </View>
      </View>
    </View>
  );
}

// =====================================================
// 录音面板
// =====================================================

const LIMIT_SECONDS = MAX_RECORDING_DURATION_MS / 1000;
const LIMIT_MINUTES = LIMIT_SECONDS / 60;
const LIMIT_REACHED_LABEL = `已录满 ${LIMIT_MINUTES} 分钟`;

type RecordingPhase = 'idle' | 'starting' | 'preparing' | 'active' | 'stopping' | 'saveFailed' | 'discarding' | 'limitReached';

/** Modal recording sheet built on the shared BottomSheet with custom close confirmation. */
function RecordingPanel({
  visible,
  phase,
  isRecording,
  saveError,
  seconds,
  waveHeights,
  onStop,
  onClose,
  onContinue,
}: {
  visible: boolean;
  phase: RecordingPhase;
  isRecording: boolean;
  saveError: string | null;
  seconds: number;
  waveHeights: number[];
  onStop: () => void;
  onClose: () => void;
  /** 录满后在同一个会话里接着录下一段。 */
  onContinue: () => void;
}) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const [displayedPhase, setDisplayedPhase] = useState<Exclude<RecordingPhase, 'idle' | 'starting'>>('preparing');
  if (phase !== 'idle' && phase !== 'starting' && phase !== displayedPhase) {
    setDisplayedPhase(phase);
  }
  const elapsed = formatTime(seconds);
  const limitReached = displayedPhase === 'limitReached';
  const busy = displayedPhase === 'preparing' || displayedPhase === 'stopping' || displayedPhase === 'discarding';
  const secondsLeft = LIMIT_SECONDS - seconds;
  const nearLimit = isRecording && secondsLeft > 0 && secondsLeft <= LIMIT_WARNING_SECONDS;
  const stacked = fontScale >= 1.5;

  useEffect(() => {
    if (visible && limitReached) AccessibilityInfo.announceForAccessibility(LIMIT_REACHED_LABEL);
  }, [visible, limitReached]);
  useEffect(() => {
    if (visible && saveError) AccessibilityInfo.announceForAccessibility(saveError);
  }, [visible, saveError]);

  return (
    <BottomSheet
      visible={visible}
      closeDisabled={busy}
      onRequestClose={onClose}
      dismissOnBackdropPress={false}
      allowPanDownToClose={false}
    >
      <BottomSheetScrollView
        key={limitReached ? 'saved' : 'recording'}
        contentContainerStyle={limitReached ? styles.limitNotice : styles.panelBody}
        automaticallyAdjustContentInsets={false}
        bounces={false}
        overScrollMode="never"
      >
        {limitReached ? (
          <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.limitTitle}>
            {LIMIT_REACHED_LABEL}
          </Text>
        ) : (
          <>
            <Text
              accessibilityLabel={`录音时长 ${elapsed}，最长 ${LIMIT_MINUTES} 分钟`}
              dynamicTypeRamp="largeTitle"
              style={[styles.elapsed, nearLimit && styles.elapsedNearLimit]}
            >
              {elapsed}
              <Text dynamicTypeRamp="title3" style={styles.elapsedLimit}>
                {`${stacked ? '\n最长 ' : ' / '}${formatTime(LIMIT_SECONDS)}`}
              </Text>
            </Text>

            <View style={styles.meter}>
              {saveError ? (
                <Text dynamicTypeRamp="footnote" style={styles.panelError}>{saveError}</Text>
              ) : (
                <View
                  accessible={false}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={styles.sheetWaveform}
                >
                  {waveHeights.map((barHeight, index) => (
                    <View
                      key={index}
                      style={[
                        styles.sheetWaveBar,
                        !isRecording && styles.sheetWaveBarIdle,
                        { height: barHeight },
                      ]}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </BottomSheetScrollView>

      {limitReached ? (
        <>
          <DarkButton size="large" label="继续" leadingIcon={Mic} onPress={onContinue} />
          <Button
            variant="link"
            size="md"
            onPress={onClose}
            style={styles.panelSecondary}
          >
            <ButtonText style={styles.panelSecondaryLabel}>完成</ButtonText>
          </Button>
        </>
      ) : (
        <DarkButton
          size="large"
          label={'停止'}
          leadingIcon={saveError ? undefined : Square}
          leadingIconFilled
          loading={displayedPhase === 'stopping'}
          disabled={busy}
          onPress={onStop}
        />
      )}
    </BottomSheet>
  );
}

// =====================================================
// 录音页面
// =====================================================

export default function RecordingPage() {
  const queue = useRecordingQueue();
  if (!queue) return <ScreenLoading />;
  return <RecordingRoute key={queue.ownerId} queue={queue} />;
}

function RecordingRoute({ queue }: Pick<RecordingSessionProps, 'queue'>) {
  const snapshot = useRecordingSnapshot(queue);
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{
    topic?: string;
    topicId?: string | string[];
    recordingId?: string | string[];
    localSessionId?: string;
  }>();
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
  const recordingIdParam = Array.isArray(params.recordingId) ? params.recordingId[0] : params.recordingId;
  const topicIdParam = Array.isArray(params.topicId) ? params.topicId[0] : params.topicId;
  const topicId = topicIdParam && /^\d+$/.test(topicIdParam) ? Number(topicIdParam) : null;
  const recordingId = recordingIdParam && /^\d+$/.test(recordingIdParam) ? Number(recordingIdParam) : null;
  const localId = typeof params.localSessionId === 'string' ? params.localSessionId : undefined;
  const topic = formatRecordingTitle(typeof params.topic === 'string' ? params.topic : null, topicId);

  // 只在切换路由会话时重置页面，首次上传拿到服务端 ID 时保留当前录音。
  return (
    <RecordingSession
      key={recordingId || localId || `new:${topicId ?? topic}`}
      queue={queue}
      snapshot={snapshot}
      localId={localId}
      recordingId={recordingId}
      topic={topic}
      topicId={topicId}
    />
  );
}

function RecordingSession(props: RecordingSessionProps) {
  const { queue, snapshot, topic, topicId } = props;
  const {
    recordings, sessionId: recordingSessionId, localSessionId, noteCreatedAt,
    loading: sessionLoading, loadFailed, refresh, resolveUri, markDeleted,
  } = useRecordingSession(props);
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Expo Audio 录音器
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    directory: 'document',
  });

  const recorderState = useAudioRecorderState(recorder, 250);

  // 页面状态
  const [recordingPhase, setRecordingPhase] = useState<RecordingPhase>('idle');
  const [stoppedSeconds, setStoppedSeconds] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [waveHeights, setWaveHeights] = useState(REST_WAVE);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [recordingControlsHeight, setRecordingControlsHeight] = useState(160);
  const { reduceMotion } = useAccessibility();
  // 录满后这一段已经保存，面板只等用户选择续录或完成，不算录音进行中。
  const recordingInProgress = recordingPhase !== 'idle' && recordingPhase !== 'limitReached';
  // 拿到麦克风权限就显示面板，不等录音器准备完，点击后立刻有反馈。
  const sheetVisible = recordingPhase !== 'idle' && recordingPhase !== 'starting';
  const isRecording = recordingPhase === 'active' && recorderState.isRecording;
  const animateWaveform = isRecording && !reduceMotion;
  // 原生录音器停止后会清零，保存及重试期间仍显示刚录完的时长。
  const seconds = recordingPhase === 'stopping' || recordingPhase === 'saveFailed'
    ? stoppedSeconds
    : Math.floor((recorderState.durationMillis || 0) / 1000);

  const playerRef = useRef<ReturnType<typeof startRecordingPlayback> | null>(null);
  const stopInProgressRef = useRef(false);
  const startedAt = useRef('');
  const unsaved = useRef<RecordingDraft | null>(null);
  // The discard confirmation stays open while recording continues, so its answer checks the phase as it is then.
  const recordingPhaseRef = useRef(recordingPhase);
  useEffect(() => {
    recordingPhaseRef.current = recordingPhase;
  }, [recordingPhase]);

  // 动态波形
  useEffect(() => {
    if (!animateWaveform) return;

    const interval = setInterval(() => {
      setWaveHeights(
        Array.from(
          { length: 20 },
          () => Math.floor(Math.random() * 40) + 8
        )
      );
    }, 120);

    return () => clearInterval(interval);
  }, [animateWaveform]);

  const releasePlayer = useCallback(() => {
    playerRef.current?.remove();
    playerRef.current = null;
  }, []);

  useEffect(() => releasePlayer, [releasePlayer]);

  // 开始录音
  const startRecording = async () => {
    if (recordingInProgress) return;
    // 录满后续录时面板已经打开，不经过会把面板收起的 starting。
    setRecordingPhase(recordingPhase === 'limitReached' ? 'preparing' : 'starting');
    try {
      const permission =
        await AudioModule.requestRecordingPermissionsAsync();

      if (!permission.granted) {
        setRecordingPhase('idle');
        Alert.alert(
          '麦克风权限',
          '请在系统设置中允许应用访问麦克风。'
        );
        return;
      }

      setRecordingPhase('preparing');
      releasePlayer();
      setPlayingId(null);
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = new Date().toISOString();
      setRecordingPhase('active');
    } catch {
      setRecordingPhase('idle');
      Alert.alert('无法开始录音', '请检查麦克风和存储空间后重试。');
    }
  };

  // 等到录音文件和队列记录都保存在本机，不等待网络。
  const stopRecording = useCallback(async () => {
    if ((recordingPhase !== 'active' && recordingPhase !== 'saveFailed') || stopInProgressRef.current) return;
    stopInProgressRef.current = true;
    setRecordingPhase('stopping');
    try {
      if (!unsaved.current) {
        const durationMillis = recorder.getStatus().durationMillis || recorderState.durationMillis;
        setStoppedSeconds(Math.floor(durationMillis / 1000));
        await recorder.stop();
        if (!recorder.uri) throw new Error('录音文件不可用。');
        unsaved.current = {
          id: randomUUID(),
          sessionId: recordingSessionId,
          localSessionId,
          topicId,
          title: topic,
          recordedAt: startedAt.current,
          durationMillis,
          sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
          uri: recorder.uri,
        };
      }
      await queue.enqueue(unsaved.current);
      // 录满的一段保存后不收起面板：用户可能还在讲，要让他知道已经停了。
      const reachedLimit = unsaved.current.durationMillis >= MAX_RECORDING_DURATION_MS;
      if (Platform.OS === 'web') URL.revokeObjectURL(unsaved.current.uri);
      unsaved.current = null;
      setRecordingPhase(reachedLimit ? 'limitReached' : 'idle');
      setWaveHeights(REST_WAVE);
    } catch (error) {
      if (unsaved.current) {
        if (__DEV__) console.warn('录音保存失败：', error);
        setSaveError(recordingSaveErrorMessage(error));
        setRecordingPhase('saveFailed');
      } else {
        setRecordingPhase(recorder.getStatus().isRecording ? 'active' : 'idle');
        Alert.alert('录音未保存', '无法取得录音文件，请重试。');
      }
    } finally {
      stopInProgressRef.current = false;
    }
  }, [recordingPhase, recorder, recorderState.durationMillis, topic, topicId, localSessionId, recordingSessionId, queue]);

  useEffect(() => {
    if (recordingPhase === 'active' && recorderState.durationMillis >= MAX_RECORDING_DURATION_MS) {
      const timeout = setTimeout(() => void stopRecording(), 0);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [recordingPhase, recorderState.durationMillis, stopRecording]);

  // 放弃这段录音：停止录音器并删掉刚录的文件，不进入待上传队列
  const discardRecording = useCallback(async () => {
    if (!['active', 'saveFailed'].includes(recordingPhaseRef.current) || stopInProgressRef.current) return;
    stopInProgressRef.current = true;
    setRecordingPhase('discarding');
    try {
      if (!unsaved.current) await recorder.stop();
      const uri = unsaved.current?.uri ?? recorder.uri;
      if (uri && Platform.OS !== 'web') {
        const audioFile = new File(uri);
        if (audioFile.exists) audioFile.delete();
      }
      if (uri && Platform.OS === 'web') URL.revokeObjectURL(uri);
      unsaved.current = null;
      setRecordingPhase('idle');
      setWaveHeights(REST_WAVE);
    } catch {
      setRecordingPhase(unsaved.current ? 'saveFailed' : 'active');
      Alert.alert('未能放弃这段录音', '请重试。');
    } finally {
      stopInProgressRef.current = false;
    }
  }, [recorder]);

  const closeRecordingPanel = useCallback(() => {
    if (recordingPhase === 'limitReached') {
      setRecordingPhase('idle');
      return;
    }
    if (recordingPhase !== 'active' && recordingPhase !== 'saveFailed') return;
    confirmDiscard({
      title: '放弃这段录音？',
      message: '已录制的内容不会保存。',
      discardLabel: '放弃录音',
      keepLabel: recordingPhase === 'saveFailed' ? '保留' : '继续录音',
      onDiscard: () => void discardRecording(),
    });
  }, [recordingPhase, discardRecording]);

  // 返回先处理面板，不重放离开录音页的导航操作。
  usePreventRemove(recordingPhase !== 'idle', closeRecordingPanel);
  useFocusEffect(useCallback(() => {
    // Android 从深链直接打开时可能没有可退回的路由。
    if (Platform.OS !== 'android' || !sheetVisible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRecordingPanel();
      return true;
    });
    return () => subscription.remove();
  }, [sheetVisible, closeRecordingPanel]));

  // 播放与暂停
  const playRecording = (item: RecordingItem) => {
    if (playerRef.current?.id === item.local_id) {
      const pause = playingId === item.local_id;
      setPlayingId(pause ? null : item.local_id);
      playerRef.current.setPaused(pause);
      return;
    }
    releasePlayer();
    setPlayingId(item.local_id);
    playerRef.current = startRecordingPlayback(item, queue.ownerId, resolveUri, error => {
      playerRef.current = null;
      setPlayingId(null);
      if (error) Alert.alert('无法播放录音', error);
    });
  };

  // 分享录音
  const shareRecording = async (item: RecordingItem) => {
    let download: File | undefined;
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available || (Platform.OS === 'web' && item.uploadStatus)) {
        Alert.alert('提示', '当前设备不支持文件分享。');
        return;
      }

      const uri = await resolveUri(item);
      if (!uri) throw new Error('录音暂不可用。');
      if (Platform.OS !== 'web' && /^https?:/.test(uri)) {
        download = new File(Paths.cache, `recording-${randomUUID()}.m4a`);
        await File.downloadFileAsync(uri, download);
      }
      await Sharing.shareAsync(download?.uri ?? uri, {
        mimeType: 'audio/m4a',
        dialogTitle: '分享',
      });
    } catch {
      Alert.alert('暂时无法分享录音', '请稍后重试。');
    } finally {
      if (download?.exists) download.delete();
    }
  };

  const removeRecording = async (item: RecordingItem) => {
    if (item.uploadStatus || fragmentSyncStatus(item) === 'uploading') {
      Alert.alert('删除失败', '录音正在上传，请上传完成后再删除。');
      return;
    }
    if (deletingIds.has(item.local_id)) return;

    const sessionId = item.session_id ?? recordingSessionId;
    const fragmentId = item.fragment_id;
    if (!sessionId || !fragmentId) {
      Alert.alert('删除失败', '无法获取录音片段或会话信息。');
      return;
    }

    setDeletingIds(previous => {
      const next = new Set(previous);
      next.add(item.local_id);
      return next;
    });

    try {
      await deleteRecordingFragment(sessionId, fragmentId);
      if (playerRef.current?.id === item.local_id) {
        releasePlayer();
        setPlayingId(null);
      }
      markDeleted(fragmentId);
    } catch {
      Alert.alert('删除失败', '请检查网络后重试。');
    } finally {
      setDeletingIds(previous => {
        const next = new Set(previous);
        next.delete(item.local_id);
        return next;
      });
    }
  };

  // 删除不可恢复：从菜单选择后再确认一次
  const confirmRemoveRecording = (item: RecordingItem, title: string) => {
    confirmDiscard({
      title: `删除“${title}”？`,
      message: '删除后无法恢复。',
      discardLabel: '删除',
      keepLabel: '关闭',
      onDiscard: () => void removeRecording(item),
    });
  };

  // 返回
  const handleBack = () => {
    router.back();
  };

  const openImages = () => {
    if (recordingInProgress) {
      Alert.alert('提示', '请先结束当前录音。');
      return;
    }
    router.push({
      pathname: '/recorder/images',
      params: recordingSessionId ? { sessionId: String(recordingSessionId) } : {},
    });
  };

  const noteDate = noteCreatedAt ? formatNoteDate(noteCreatedAt) : null;

  return (
    <View style={styles.screen}>
      <View
        style={styles.screen}
        pointerEvents={sheetVisible ? 'none' : 'auto'}
        accessibilityElementsHidden={sheetVisible}
        importantForAccessibility={sheetVisible ? 'no-hide-descendants' : 'auto'}
      >
        {/* ================================= */}
        {/* 顶部浮动导航 */}
        {/* ================================= */}

        <FloatingHeader
          onBack={handleBack}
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
                disabled={recordingInProgress}
                accessibilityLabel="更多操作"
                style={[styles.toolbarButton, recordingInProgress && styles.disabledFade]}
              >
                <Ellipsis size={24} color={palette.foreground} strokeWidth={2} accessible={false} />
              </ActionMenu>
            </GlassToolbar>
          }
        />

        {/* ================================= */}
        {/* 页面主体 */}
        {/* ================================= */}

        {/* 已完成录音列表，笔记标题随列表滚动并从浮动顶栏下方滑过 */}
        <ScrollView
          style={styles.fill}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: insets.top + headerHeight,
              // 留出浮动控制区及间距，让最后一条录音可以滚动到按钮上方。
              paddingBottom: insets.bottom + recordingControlsHeight + 24,
              paddingLeft: 20 + insets.left,
              paddingRight: 20 + insets.right,
            },
          ]}
        >
          <View style={styles.noteHeading}>
            <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.noteTitle}>
              {topic}
            </Text>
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
            sessionLoading ? (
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
                    playing={playingId === item.local_id}
                    deleting={deletingIds.has(item.local_id)}
                    onPlay={() => playRecording(item)}
                    onShare={() => void shareRecording(item)}
                    onDelete={() => confirmRemoveRecording(item, title)}
                    onRetry={() => void queue.retry(item.local_id).catch(() => Alert.alert('暂时无法重试'))}
                  />
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* ================================= */}
        {/* 底部录音控制区 */}
        {/* ================================= */}

        <View
          pointerEvents="box-none"
          onLayout={event => setRecordingControlsHeight(event.nativeEvent.layout.height)}
          style={[
            styles.controls,
            {
              bottom: insets.bottom + 8,
              left: 20 + insets.left,
              right: 20 + insets.right,
            },
          ]}
        >
          {/* 主录音按钮 */}
          <View pointerEvents="box-none" style={styles.recordSlot}>
            <GlassPressable
              tone="dark"
              onPress={startRecording}
              disabled={recordingInProgress}
              accessibilityLabel="开始录音"
              surfaceStyle={styles.recordButton}
            >
              <Mic
                size={34}
                color={palette.primaryForeground}
                strokeWidth={2}
                accessible={false}
              />
            </GlassPressable>
          </View>
        </View>
      </View>

      <RecordingPanel
        visible={sheetVisible}
        phase={recordingPhase}
        isRecording={isRecording}
        saveError={recordingPhase === 'saveFailed' ? saveError : null}
        seconds={recordingPhase === 'preparing' ? 0 : seconds}
        waveHeights={animateWaveform ? waveHeights : REST_WAVE}
        onStop={stopRecording}
        onClose={closeRecordingPanel}
        onContinue={startRecording}
      />
    </View>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.screen },

  waveform: { height: 24, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 3, overflow: 'hidden' },
  waveformBar: { borderRadius: 4 },

  card: { width: '100%', padding: 20, borderRadius: 24, backgroundColor: palette.surface },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardHeading: { minWidth: 0, flex: 1, gap: 4 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardTitle: { ...Typography.headline, flex: 1, color: palette.foreground },
  statusBadge: {
    flexShrink: 0,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeSyncing: { backgroundColor: palette.selectionSurface },
  statusBadgePending: { backgroundColor: palette.warningSurface },
  statusBadgeFailed: {
    backgroundColor: palette.destructiveSurface,
    borderColor: palette.destructiveBorder,
  },
  statusBadgeDeleting: { backgroundColor: palette.destructiveSurface },
  statusBadgeLabel: { ...Typography.caption1Emphasized },
  statusLabelSyncing: { color: palette.selection },
  statusLabelPending: { color: palette.warning },
  statusLabelDanger: { color: palette.destructive },
  syncError: { ...Typography.footnote, color: palette.destructive, marginTop: 6 },
  retry: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  retryText: { color: palette.selection, textAlign: 'left' },
  metaText: { ...Typography.footnote, color: palette.mutedForeground },
  metaDuration: { ...Typography.footnoteEmphasized, color: palette.foreground },
  moreButton: { height: 44, width: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  playbackRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: 12,
  },
  playButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, backgroundColor: palette.muted },
  cardWaveform: { flex: 1, overflow: 'hidden' },
  pressedFade: { opacity: DIMMED_OPACITY },
  disabledFade: { opacity: DISABLED_OPACITY },

  panelBody: { gap: 12 },
  meter: { minHeight: 64, justifyContent: 'center' },
  panelError: { ...Typography.footnote, color: palette.destructive, textAlign: 'center' },
  elapsed: { ...Typography.largeTitle, fontVariant: ['tabular-nums'], color: palette.foreground, textAlign: 'center' },
  elapsedNearLimit: { color: palette.destructive },
  elapsedLimit: { ...Typography.title3, color: palette.mutedForeground },
  limitNotice: { paddingBottom: 24 },
  limitTitle: { ...Typography.title2, color: palette.foreground, textAlign: 'center' },
  panelSecondary: { paddingVertical: 0 },
  panelSecondaryLabel: { color: palette.foreground },
  sheetWaveform: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: palette.muted,
  },
  sheetWaveBar: { width: 3, borderRadius: 4, backgroundColor: palette.accent },
  sheetWaveBarIdle: { backgroundColor: palette.accentMuted },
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
