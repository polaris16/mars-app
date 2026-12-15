import { ActionMenu, type ActionMenuItem } from '@/components/action-menu';
import { ContentSurface } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassPressable, GlassToolbar } from '@/components/glass-surface';
import { RecordingEmptyState } from '@/components/recording-empty-state';
import { useGlassAccessibility } from '@/components/ui/liquid-glass';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import {
  getPendingRecordingPlaybackUri,
  loadPendingRecordings,
  removePendingRecording,
  savePendingRecording,
  type PendingRecordingEntry,
} from '@/services/pending-recordings';
import {
  deleteRecordingFragment,
  getRecordingSessionDetail,
  processPendingRecordingUpload,
} from '@/services/recordingService';

import type { RecordingItem, RecordingSessionDetail } from '@/types/recording';
import { confirmDiscard } from '@/utils/confirm-discard';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AudioModule,
  createAudioPlayer,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const REST_WAVE = [
  8, 12, 8, 16, 8, 14, 20, 10, 16, 24,
  12, 20, 10, 26, 16, 12, 22, 9, 14, 8,
];

const CARD_WAVE = [
  8, 12, 20, 8, 16, 24, 12, 20, 8,
  16, 20, 12, 24, 16, 8, 16, 12,
];

const MAX_RECORDING_DURATION_MS = 10 * 60 * 1000;
const RECORDING_SAMPLE_RATE_HZ = 44_100;

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatDuration = (milliseconds: number) => {
  return formatTime(Math.floor(milliseconds / 1000));
};

const formatDay = (date: Date) => {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('zh-CN', sameYear ? { month: 'long', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' });
};

const formatNoteDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : formatDay(date);
};

const formatRecordedAt = (value: string | null) => {
  if (!value) return '录音时间未知';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `今天 ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `昨天 ${time}`;
  return `${formatDay(date)} ${time}`;
};

const recordedAtMillis = (item: RecordingItem) => {
  const millis = Date.parse(item.recordedAt);
  return Number.isNaN(millis) ? 0 : millis;
};

function mapSessionToRecordings(session: RecordingSessionDetail): RecordingItem[] {
  const fragments = Array.isArray(session.fragments) ? session.fragments : [];
  return fragments.map(fragment => mapFragmentToRecording(
    fragment,
    session.title || session.topic_title || '录音'
  ));
}

function mapFragmentToRecording(fragment: RecordingSessionDetail['fragments'][number], fallbackTitle: string): RecordingItem {
  const asset = fragment.source_asset;
  const durationMillis = asset?.duration_ms ?? 0;
  const recordedAt = fragment.recorded_at ?? asset?.created_at ?? new Date().toISOString();
  return {
    local_id: `fragment-${fragment.fragment_id}`,
    fragment_id: fragment.fragment_id,
    session_id: fragment.session_id,
    sequence_no: fragment.sequence_no,
    contributor_id: fragment.contributor_id,
    source_type: fragment.source_type,
    is_private: fragment.is_private,
    source_asset: asset,
    content_text: fragment.content_text ?? null,
    transcript_raw: fragment.transcript_raw ?? null,
    transcript_edited: fragment.transcript_edited ?? null,
    recorded_at: recordedAt,
    attachments: fragment.attachments ?? [],
    title: asset?.filename || fallbackTitle,
    time: formatRecordedAt(recordedAt),
    recordedAt,
    duration: formatDuration(durationMillis),
    durationMillis,
    uri: asset?.download_url ?? '',
    waveform: CARD_WAVE,
  };
}

function mapPendingEntry(entry: PendingRecordingEntry): RecordingItem {
  return {
    local_id: entry.id,
    fragment_id: null,
    session_id: entry.sessionId,
    sequence_no: null,
    contributor_id: null,
    source_type: 'audio',
    is_private: false,
    source_asset: null,
    content_text: null,
    transcript_raw: null,
    transcript_edited: null,
    recorded_at: entry.recordedAt,
    attachments: [],
    title: entry.title,
    time: formatRecordedAt(entry.recordedAt),
    recordedAt: entry.recordedAt,
    duration: formatDuration(entry.durationMillis),
    durationMillis: entry.durationMillis,
    uri: entry.uri,
    waveform: CARD_WAVE,
    uploadStatus: 'uploading',
  };
}

function mergeServerAndPendingRecordings(serverItems: RecordingItem[], currentItems: RecordingItem[]) {
  const pendingItems = currentItems.filter(item => item.uploadStatus);
  const serverIds = new Set(serverItems.map(item => item.fragment_id));
  return [...pendingItems.filter(item => item.fragment_id === null || !serverIds.has(item.fragment_id)), ...serverItems];
}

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

function RecordingCard({
  item,
  title,
  onPlay,
  onShare,
  onDelete,
  playing,
  deleting,
}: {
  item: RecordingItem;
  title: string;
  onPlay: () => void;
  onShare: () => void;
  onDelete: () => void;
  playing: boolean;
  deleting: boolean;
}) {
  const styles = useStyles();
  const palette = usePalette();
  // 同步中的录音还不能删除，菜单里不显示删除项
  const canDelete = item.uploadStatus !== 'uploading';
  return (
    <View style={styles.card}>
      {/* 标题区域 */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeading}>
          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="headline" style={styles.cardTitle}>
              {title}
            </Text>

            {item.uploadStatus && (
              <View style={styles.statusBadge}>
                <Text dynamicTypeRamp="caption1" style={styles.statusBadgeLabel}>同步中</Text>
              </View>
            )}
            {deleting && (
              <View style={styles.statusBadge}>
                <Text dynamicTypeRamp="caption1" style={styles.statusBadgeLabel}>删除中…</Text>
              </View>
            )}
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
          actions={canDelete ? [SHARE_ACTION, DELETE_ACTION] : [SHARE_ACTION]}
          onSelect={id => (id === DELETE_ACTION.id ? onDelete() : onShare())}
          disabled={deleting}
          accessibilityLabel={`${title}的更多操作`}
          style={[styles.moreButton, deleting && styles.disabledFade]}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={20}
            color={palette.subtleForeground}
          />
        </ActionMenu>
      </View>

      {/* 播放区域 */}
      <View style={styles.playbackRow}>
        <Pressable
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityLabel={playing ? '暂停播放' : '播放录音'}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressedFade]}
        >
          <Ionicons
            name={playing ? 'pause' : 'play'}
            size={17}
            color={palette.subtleForeground}
          />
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

/** Slides up over the page; the caller renders the fading scrim that blocks touches behind it. */
function RecordingPanel({
  isRecording,
  isPreparing,
  isStopping,
  isDiscarding,
  seconds,
  waveHeights,
  onStop,
  onCancel,
}: {
  isRecording: boolean;
  isPreparing: boolean;
  isStopping: boolean;
  isDiscarding: boolean;
  seconds: number;
  waveHeights: number[];
  onStop: () => void;
  /** Leaves the panel without keeping the recording; the caller confirms first. */
  onCancel: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const elapsed = formatTime(seconds);
  const busy = isPreparing || isStopping || isDiscarding;

  return (
    <Animated.View
      entering={SlideInDown.duration(250).easing(Easing.out(Easing.cubic))}
      exiting={SlideOutDown.duration(200).easing(Easing.in(Easing.cubic))}
      accessibilityViewIsModal
      onAccessibilityEscape={onCancel}
      pointerEvents="box-none"
      style={styles.panelDock}
    >
      <ContentSurface style={[styles.panel, { paddingBottom: insets.bottom + 20 }]}>
        {/* 取消在面板左上角：不保存也能离开面板 */}
        <View style={styles.panelHeader}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onCancel}
            style={({ pressed }) => [styles.panelCancel, busy ? styles.disabledFade : pressed && styles.pressedFade]}
          >
            <Text dynamicTypeRamp="body" style={styles.panelCancelLabel}>取消</Text>
          </Pressable>
        </View>

        <Text
          accessibilityLabel={`录音时长 ${elapsed}`}
          dynamicTypeRamp="largeTitle"
          style={styles.elapsed}
        >
          {elapsed}
        </Text>

        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.sheetWaveform}
        >
          {waveHeights.map((height, index) => (
            <View
              key={index}
              style={[styles.sheetWaveBar, !isRecording && styles.sheetWaveBarIdle, { height }]}
            />
          ))}
        </View>

        <DarkButton
          size="large"
          label={isStopping ? '正在保存到本机…' : '停止并保存'}
          leadingIcon="stop"
          loading={isStopping}
          disabled={busy}
          onPress={onStop}
        />
      </ContentSurface>
    </Animated.View>
  );
}

// =====================================================
// 录音页面
// =====================================================

export default function RecordingPage() {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();

  const params = useLocalSearchParams<{
    topic?: string;
    topicId?: string | string[];
    recordingId?: string | string[];
    /** Set when the session was just created, so there is nothing to load yet. */
    newSession?: string;
  }>();
  const isNewSession = params.newSession === '1';

  const topic =
    typeof params.topic === 'string' ? params.topic : '语音记录';
  const recordingIdParam = Array.isArray(params.recordingId) ? params.recordingId[0] : params.recordingId;
  const topicIdParam = Array.isArray(params.topicId) ? params.topicId[0] : params.topicId;
  const topicId = topicIdParam && /^\d+$/.test(topicIdParam) ? Number(topicIdParam) : null;
  const recordingId = recordingIdParam?.trim();
  const routedRecordingSessionId = recordingId && /^\d+$/.test(recordingId) ? Number(recordingId) : null;
  const [recordingSessionId, setRecordingSessionId] = useState<number | null>(routedRecordingSessionId);

  useEffect(() => {
    setRecordingSessionId(routedRecordingSessionId);
  }, [routedRecordingSessionId]);

  // Expo Audio 录音器
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    directory: 'document',
  });

  const recorderState = useAudioRecorderState(recorder, 250);

  const isRecording = recorderState.isRecording;
  const seconds = Math.floor(
    (recorderState.durationMillis || 0) / 1000
  );

  // 页面状态
  const [recordingPhase, setRecordingPhase] = useState<'idle' | 'starting' | 'preparing' | 'active' | 'stopping' | 'discarding'>('idle');
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [sessionLoadState, setSessionLoadState] = useState<SessionLoadState | null>(null);
  const [sessionRetry, setSessionRetry] = useState(0);
  const currentSessionLoadState = sessionLoadState?.sessionId === recordingId ? sessionLoadState : null;
  const sessionLoading = Boolean(recordingId && !isNewSession && (!currentSessionLoadState || currentSessionLoadState.status === 'loading'));
  const sessionLoadError = currentSessionLoadState?.status === 'error' ? currentSessionLoadState.message : null;
  const [waveHeights, setWaveHeights] = useState(REST_WAVE);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [recordingControlsHeight, setRecordingControlsHeight] = useState(160);
  // 新建的会话或没有会话时没有要加载的详情，日期直接用今天。
  const [noteCreatedAt, setNoteCreatedAt] = useState<string | null>(
    () => recordingSessionId && !isNewSession ? null : new Date().toISOString(),
  );
  const { reduceMotion } = useGlassAccessibility();
  const recordingInProgress = recordingPhase !== 'idle';
  // 拿到麦克风权限就显示面板，不等录音器准备完，点击后立刻有反馈。
  const sheetVisible = recordingPhase === 'preparing' || recordingPhase === 'active' || recordingPhase === 'stopping' || recordingPhase === 'discarding';
  const animateWaveform = isRecording && sheetVisible && !reduceMotion;

  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const stopInProgressRef = useRef(false);
  const uploadsInFlightRef = useRef(new Set<string>());
  // The discard confirmation stays open while recording continues, so its answer checks the phase as it is then.
  const recordingPhaseRef = useRef(recordingPhase);
  useEffect(() => {
    recordingPhaseRef.current = recordingPhase;
  }, [recordingPhase]);

  usePreventRemove(recordingInProgress);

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

  // 清理播放器
  useEffect(() => {
    return () => {
      playerRef.current?.remove();
      playerRef.current = null;
    };
  }, []);

  const refreshSessionRecordings = useCallback(async (
    sessionId: number,
    completedLocalId?: string,
    completedAssetId?: number,
  ): Promise<boolean> => {
    const session = await getRecordingSessionDetail(sessionId);
    if (!Array.isArray(session.fragments)) throw new Error('录音详情未返回片段数据。');
    const serverItems = mapSessionToRecordings(session);

    if (completedAssetId != null) {
      const completedItemExists = serverItems.some(
        item => item.source_asset?.asset_id === completedAssetId,
      );
      if (!completedItemExists) return false;
    }

    setRecordings(current => mergeServerAndPendingRecordings(
      serverItems,
      completedLocalId
        ? current.filter(item => item.local_id !== completedLocalId)
        : current,
    ));
    setSessionLoadState({ sessionId: String(sessionId), status: 'loaded' });
    return true;
  }, []);

  const refreshSessionRecordingsById = useCallback(async () => {
    if (!recordingId) return;
    const session = await getRecordingSessionDetail(recordingId);
    if (!Array.isArray(session.fragments)) throw new Error('录音详情未返回片段数据。');
    const serverItems = mapSessionToRecordings(session);
    setRecordings(current => mergeServerAndPendingRecordings(serverItems, current));
    setSessionLoadState({ sessionId: recordingId, status: 'loaded' });
  }, [recordingId]);

  useEffect(() => {
    if (!recordingSessionId || !recordingId || isNewSession) return;
    let active = true;
    void Promise.all([
      getRecordingSessionDetail(recordingId),
      loadPendingRecordings(recordingSessionId),
    ])
      .then(([session, pendingEntries]) => {
        if (!active) return;
        if (!Array.isArray(session.fragments)) throw new Error('录音详情未返回片段数据。');
        setNoteCreatedAt(session.created_at ?? session.last_recorded_at ?? new Date().toISOString());
        const serverItems = mapSessionToRecordings(session);
        const pendingItems = pendingEntries.map(mapPendingEntry);
        setRecordings(current => mergeServerAndPendingRecordings(
          serverItems,
          [...current.filter(item => item.uploadStatus), ...pendingItems]
        ));
        setSessionLoadState({ sessionId: recordingId, status: 'loaded' });
      })
      .catch(error => {
        if (!active) return;
        console.error('获取录音会话详情失败：', error);
        setSessionLoadState({
          sessionId: recordingId,
          status: 'error',
          message: error instanceof Error ? error.message : '无法加载录音详情，请稍后重试。',
        });
        void loadPendingRecordings(recordingSessionId).then(entries => {
          if (active) setRecordings(current => mergeServerAndPendingRecordings([], [
            ...current.filter(item => item.uploadStatus),
            ...entries.map(mapPendingEntry),
          ]));
        }).catch(storageError => console.error('读取本地待上传录音失败：', storageError));
      });
    return () => {
      active = false;
    };
  }, [recordingId, recordingSessionId, isNewSession, sessionRetry]);

  // 开始录音
  const startRecording = async () => {
    if (recordingInProgress) return;
    setRecordingPhase('starting');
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
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();

      setRecordingPhase('active');
    } catch (error) {
      setRecordingPhase('idle');
      console.error('开始录音失败：', error);
      Alert.alert('录音失败', '无法启动麦克风，请检查设备权限。');
    }
  };

  const uploadRecording = useCallback(async (item: RecordingItem) => {
    if (uploadsInFlightRef.current.has(item.local_id)) return;
    uploadsInFlightRef.current.add(item.local_id);

    try {
      while (true) {
        try {
          const entries = await loadPendingRecordings(recordingSessionId);
          let entry = entries.find(pending => pending.id === item.local_id);
          if (!entry) {
            entry = {
              id: item.local_id,
              sessionId: recordingSessionId,
              topicId,
              title: item.title,
              recordedAt: item.recordedAt,
              durationMillis: item.durationMillis,
              sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
              uri: item.uri,
            };
          }
          const result = await processPendingRecordingUpload(entry);
          const effectiveSessionId = result.session_id
            ?? result.effective_session_id
            ?? entry.sessionId;
          if (effectiveSessionId != null) {
            setRecordingSessionId(effectiveSessionId);
          }
          if (!result.fragment) {
            if (effectiveSessionId != null) {
              try {
                const replaced = await refreshSessionRecordings(
                  effectiveSessionId,
                  item.local_id,
                  result.asset_id,
                );
                if (replaced) {
                  await removePendingRecording(item.local_id, item.uri);
                }
              } catch (refreshError) {
                console.error('录音上传成功后刷新会话详情失败：', refreshError);
              }
            }
            break;
          }

          const serverItem = mapFragmentToRecording(result.fragment, topic);
          await removePendingRecording(item.local_id, item.uri);
          setRecordings(current => {
            const remainingServerItems = current.filter(recording => !recording.uploadStatus && recording.fragment_id !== serverItem.fragment_id);
            const remainingPendingItems = current.filter(recording => recording.uploadStatus && recording.local_id !== item.local_id);
            return [...remainingPendingItems, serverItem, ...remainingServerItems];
          });
          break;
        } catch (error) {
          console.warn('录音后台任务暂时无法继续，将自动重试。', error);
          await new Promise<void>(resolve => setTimeout(resolve, 60_000));
        }
      }
    } finally {
      uploadsInFlightRef.current.delete(item.local_id);
    }
  }, [recordingSessionId, refreshSessionRecordings, topic, topicId]);

  useEffect(() => {
    if (!recordingSessionId) return;
    let active = true;
    void loadPendingRecordings(recordingSessionId)
      .then(entries => {
        if (!active) return;
        for (const entry of entries) {
          void uploadRecording(mapPendingEntry(entry));
        }
      })
      .catch(error => console.error('读取待上传录音队列失败：', error));
    return () => {
      active = false;
    };
  }, [recordingSessionId, uploadRecording]);

  // 停止并保存
  const stopRecording = useCallback(async () => {
    if (recordingPhase !== 'active' || stopInProgressRef.current) return;
    stopInProgressRef.current = true;
    setRecordingPhase('stopping');
    try {
      const durationMillis = recorderState.durationMillis || 0;

      await recorder.stop();

      const uri = recorder.uri;

      if (uri) {
        const recordedAt = new Date().toISOString();
        const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const newRecording: RecordingItem = {
          local_id: localId,
          fragment_id: null,
          session_id: recordingSessionId,
          sequence_no: null,
          contributor_id: null,
          source_type: 'audio',
          is_private: false,
          source_asset: null,
          content_text: null,
          transcript_raw: null,
          transcript_edited: null,
          recorded_at: recordedAt,
          attachments: [],
          title: topic,
          time: formatRecordedAt(recordedAt),
          recordedAt,
          duration: formatDuration(durationMillis),
          durationMillis,
          uri,
          waveform: CARD_WAVE,
          uploadStatus: 'uploading',
        };

        try {
          await savePendingRecording({
            id: localId,
            sessionId: recordingSessionId,
            topicId,
            title: topic,
            recordedAt,
            durationMillis,
            sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
            uri,
          }, uri);
        } catch (storageError) {
          console.error('保存待上传录音队列失败：', storageError);
        }
        setRecordings(previous => [
          newRecording,
          ...previous,
        ]);
        setRecordingPhase('idle');
        setWaveHeights(REST_WAVE);
        stopInProgressRef.current = false;
        void uploadRecording({ ...newRecording, uploadStatus: 'uploading' });
      } else {
        setRecordingPhase('idle');
        setWaveHeights(REST_WAVE);
        stopInProgressRef.current = false;
      }
    } catch (error) {
      setRecordingPhase(recorder.uri ? 'idle' : 'active');
      stopInProgressRef.current = false;
      console.error('保存录音失败：', error);
      Alert.alert('保存失败', error instanceof Error ? error.message : '音频文件未能成功保存。');
    }
  }, [recordingPhase, recorder, recorderState.durationMillis, recordingSessionId, topic, topicId, uploadRecording]);

  useEffect(() => {
    if (recordingPhase === 'active' && recorderState.durationMillis >= MAX_RECORDING_DURATION_MS) {
      const timeout = setTimeout(() => void stopRecording(), 0);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [recordingPhase, recorderState.durationMillis, stopRecording]);

  // 放弃这段录音：停止录音器并删掉刚录的文件，不进入待上传队列
  const discardRecording = async () => {
    if (recordingPhaseRef.current !== 'active' || stopInProgressRef.current) return;
    stopInProgressRef.current = true;
    setRecordingPhase('discarding');
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (uri && Platform.OS !== 'web') {
        const audioFile = new File(uri);
        if (audioFile.exists) audioFile.delete();
      }
      setRecordingPhase('idle');
      setWaveHeights(REST_WAVE);
    } catch (error) {
      // 录音器可能还在录，留在面板里让用户再试。
      setRecordingPhase('active');
      console.error('放弃录音失败：', error);
      Alert.alert('无法放弃录音', '请再试一次，或点“停止并保存”后在列表中删除。');
    } finally {
      stopInProgressRef.current = false;
    }
  };

  // 取消录音会丢掉已录的内容，先确认
  const cancelRecording = () => {
    if (recordingPhase !== 'active') return;
    confirmDiscard({
      title: '放弃这段录音？',
      message: '已录制的内容不会保存。',
      discardLabel: '放弃录音',
      keepLabel: '继续录音',
      onDiscard: () => void discardRecording(),
    });
  };

  // 播放与暂停
  const playRecording = async (item: RecordingItem) => {
    try {
      if (playingId === item.local_id && playerRef.current) {
        playerRef.current.pause();
        setPlayingId(null);
        return;
      }

      playerRef.current?.remove();

      const pendingId = item.uri.startsWith('pending-recording://')
        ? item.uri.slice('pending-recording://'.length)
        : null;
      const playbackUri = pendingId ? await getPendingRecordingPlaybackUri(pendingId) : item.uri;
      if (!playbackUri) throw new Error('找不到本地录音文件。');
      const player = createAudioPlayer(playbackUri);
      playerRef.current = player;

      player.addListener('playbackStatusUpdate', status => {
        if (status.didJustFinish) {
          setPlayingId(null);
        }
      });

      player.play();
      setPlayingId(item.local_id);
    } catch (error) {
      console.error('播放录音失败：', error);
      Alert.alert('播放失败', '无法播放该录音文件。');
    }
  };

  // 分享录音
  const shareRecording = async (item: RecordingItem) => {
    try {
      const available = await Sharing.isAvailableAsync();

      if (!available) {
        Alert.alert('提示', '当前设备不支持文件分享。');
        return;
      }

      await Sharing.shareAsync(item.uri, {
        mimeType: 'audio/m4a',
        dialogTitle: '分享',
      });
    } catch (error) {
      console.error('分享录音失败：', error);
      Alert.alert('分享失败', '无法分享该录音文件。');
    }
  };

  const removeRecording = async (item: RecordingItem) => {
    console.log('[recording-delete] removing recording', { localId: item.local_id, fragmentId: item.fragment_id, sessionId: item.session_id });
    if (item.uploadStatus === 'uploading') {
      Alert.alert('删除失败', '录音正在上传，请上传完成后再删除。');
      return;
    }
    if (deletingIds.has(item.local_id)) return;

    const rawSessionId = item.session_id ?? recordingSessionId;
    const sessionId = typeof rawSessionId === 'number'
      ? rawSessionId
      : Number(String(rawSessionId ?? '').trim());
    const fragmentId = typeof item.fragment_id === 'number'
      ? item.fragment_id
      : Number(String(item.fragment_id ?? '').trim());

    if (!Number.isFinite(sessionId) || !Number.isFinite(fragmentId) || fragmentId <= 0) {
      console.warn('删除录音片段参数无效：', {
        localId: item.local_id,
        rawSessionId,
        fragmentId: item.fragment_id,
      });
      Alert.alert('删除失败', '无法获取录音片段或会话信息。');
      return;
    }

    setDeletingIds(previous => {
      const next = new Set(previous);
      next.add(item.local_id);
      return next;
    });

    try {
      console.log('[recording-delete] deleting fragment', { sessionId, fragmentId, localId: item.local_id });
      await deleteRecordingFragment(sessionId, fragmentId);
      if (playingId === item.local_id) {
        playerRef.current?.remove();
        playerRef.current = null;
        setPlayingId(null);
      }
      setRecordings(previous => previous.filter(record => record.local_id !== item.local_id));
    } catch (error) {
      console.error('删除录音片段失败：', error);
      Alert.alert('删除失败', error instanceof Error ? error.message : '无法删除该录音片段，请稍后重试。');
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
      keepLabel: '取消',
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
  // 最新的在上；编号按录音先后，第一段是“录音 1”。
  const sortedRecordings = [...recordings].sort((a, b) => recordedAtMillis(b) - recordedAtMillis(a));

  return (
    <View style={styles.screen}>
      <SafeAreaView
        style={styles.screen}
        edges={['top', 'bottom']}
        importantForAccessibility={sheetVisible ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.screen}>
          {/* ================================= */}
          {/* 顶部导航 */}
          {/* ================================= */}

          <View style={styles.header}>
            <GlassBackToolbar onBack={handleBack} />
            <GlassToolbar accessibilityLabel="录音工具栏" style={styles.toolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="图片"
                onPress={openImages}
                style={({ pressed }) => [styles.toolbarButton, pressed && styles.toolbarButtonPressed]}
              >
                <Ionicons name="images-outline" size={24} color={palette.foreground} />
              </Pressable>
            </GlassToolbar>
          </View>

          {/* ================================= */}
          {/* 页面主体 */}
          {/* ================================= */}

          <View style={styles.body}>
            {/* 已完成录音列表，笔记标题随列表滚动 */}
            <ScrollView
              style={styles.fill}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.listContent,
                // 留出浮动控制区及间距，让最后一条录音可以滚动到按钮上方。
                { paddingBottom: recordingControlsHeight + 24 },
              ]}
            >
              <View style={styles.noteHeading}>
                <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.noteTitle}>
                  {topic}
                </Text>
                {noteDate && <Text dynamicTypeRamp="footnote" style={styles.noteDate}>{noteDate}</Text>}
              </View>
              {recordings.length === 0 ? (
                sessionLoading ? (
                  <View style={styles.listStatus}>
                    <Text dynamicTypeRamp="body" style={styles.loadingText}>正在加载录音记录…</Text>
                  </View>
                ) : sessionLoadError ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      if (!recordingId) return;
                      setSessionLoadState({ sessionId: recordingId, status: 'loading' });
                      setSessionRetry(value => value + 1);
                    }}
                    style={({ pressed }) => [styles.listStatus, pressed && styles.pressedFade]}
                  >
                    <Text dynamicTypeRamp="body" style={styles.errorText}>
                      {sessionLoadError} 点击重试
                    </Text>
                  </Pressable>
                ) : (
                  <RecordingEmptyState icon="mic-outline" description="点按下方麦克风开始录音" />
                )
              ) : (
                <View style={styles.cardList}>
                  {sortedRecordings.map((item, index) => {
                    const title = `录音 ${sortedRecordings.length - index}`;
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
              style={styles.controls}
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
                  <Ionicons
                    name="mic"
                    size={34}
                    color={palette.primaryForeground}
                    accessible={false}
                  />
                </GlassPressable>
              </View>

            </View>
          </View>

        </View>
      </SafeAreaView>

      {/* ================================= */}
      {/* 录音面板：模态，遮罩原地淡入并挡住背后的点击，只有面板滑动 */}
      {/* ================================= */}

      {sheetVisible && (
        <Animated.View
          entering={FadeIn.duration(250)}
          exiting={FadeOut.duration(200)}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        />
      )}
      {sheetVisible && (
        <RecordingPanel
          isRecording={isRecording}
          isPreparing={recordingPhase === 'preparing'}
          isStopping={recordingPhase === 'stopping'}
          isDiscarding={recordingPhase === 'discarding'}
          seconds={seconds}
          waveHeights={animateWaveform ? waveHeights : REST_WAVE}
          onStop={stopRecording}
          onCancel={cancelRecording}
        />
      )}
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
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: palette.muted,
    borderColor: palette.border,
  },
  statusBadgeLabel: { ...Typography.caption1, color: palette.mutedForeground },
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

  // 比可关闭弹层的遮罩浅，录音时仍能看清背后的列表。
  scrim: { backgroundColor: 'rgba(17,17,17,0.2)' },
  panelDock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  panel: {
    width: '100%',
    maxWidth: 540,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderRadius: 0,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  panelHeader: { flexDirection: 'row' },
  // Same pill as the text close button of the shared bottom sheet.
  panelCancel: { minWidth: 44, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 22, backgroundColor: palette.screen, alignItems: 'center', justifyContent: 'center' },
  panelCancelLabel: { ...Typography.body, color: palette.foreground },
  elapsed: { ...Typography.largeTitle, fontVariant: ['tabular-nums'], color: palette.foreground, textAlign: 'center' },
  sheetWaveform: {
    height: 64,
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
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toolbar: { columnGap: 8 },
  toolbarButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  toolbarButtonPressed: { backgroundColor: palette.pressedOverlay },
  body: { flex: 1, paddingHorizontal: 20, paddingBottom: 8 },
  noteHeading: { gap: 6, paddingTop: 4, paddingBottom: 20 },
  noteTitle: { ...Typography.largeTitle, color: palette.foreground },
  noteDate: { ...Typography.footnote, color: palette.mutedForeground },
  listContent: { flexGrow: 1 },
  listStatus: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 32 },
  loadingText: { ...Typography.body, color: palette.mutedForeground },
  errorText: { ...Typography.body, textAlign: 'center', color: palette.destructive },
  cardList: { gap: 12 },
  controls: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 16,
    paddingTop: 12,
  },
  recordSlot: { height: 96, width: '100%', alignItems: 'center', justifyContent: 'center' },
  recordButton: { height: 80, width: 80, alignItems: 'center', justifyContent: 'center', borderRadius: 40 },
}));

type SessionLoadState =
  | { sessionId: string; status: 'loading' | 'loaded' }
  | { sessionId: string; status: 'error'; message: string };
