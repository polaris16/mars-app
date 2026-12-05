import { BottomSheet, BottomSheetScrollView } from '@/components/bottom-sheet';
import { DarkButton } from '@/components/dark-button';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassPressable, GlassToolbar } from '@/components/glass-surface';
import { RecordingEmptyState } from '@/components/recording-empty-state';
import { useGlassAccessibility } from '@/components/ui/liquid-glass';
import { Palette, SCREEN_BACKGROUND } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { getRecordingSessionDetail, processPendingRecordingUpload } from '@/services/recordingService';
import {
  loadPendingRecordings,
  removePendingRecording,
  savePendingRecording,
  getPendingRecordingPlaybackUri,
  type PendingRecordingEntry,
} from '@/services/pending-recordings';

import type { RecordingSessionDetail } from '@/types/recording';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AudioModule,
  createAudioPlayer,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import * as Sharing from 'expo-sharing';

interface RecordingItem {
  id: string;
  title: string;
  time: string;
  recordedAt: string;
  duration: string;
  durationMillis: number;
  quality: string;
  uri: string;
  waveform: number[];
  uploadStatus?: 'uploading';
}

type SessionLoadState =
  | { sessionId: string; status: 'loading' | 'loaded' }
  | { sessionId: string; status: 'error'; message: string };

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

const formatRecordedAt = (value: string | null) => {
  if (!value) return '录音时间未知';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `今天 ${date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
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
  return {
    id: String(fragment.id),
    title: asset?.filename || fallbackTitle,
    time: formatRecordedAt(fragment.recorded_at ?? asset?.created_at ?? null),
    recordedAt: fragment.recorded_at ?? asset?.created_at ?? new Date().toISOString(),
    duration: formatDuration(durationMillis),
    durationMillis,
    quality: asset?.sample_rate_hz ? `${(asset.sample_rate_hz / 1000).toFixed(1)} kHz` : '音频',
    uri: asset?.download_url ?? '',
    waveform: CARD_WAVE,
  };
}

function mapPendingEntry(entry: PendingRecordingEntry): RecordingItem {
  const sampleRateHz = entry.sampleRateHz || RECORDING_SAMPLE_RATE_HZ;
  return {
    id: entry.id,
    title: entry.title,
    time: formatRecordedAt(entry.recordedAt),
    recordedAt: entry.recordedAt,
    duration: formatDuration(entry.durationMillis),
    durationMillis: entry.durationMillis,
    quality: `${(sampleRateHz / 1000).toFixed(1)} kHz`,
    uri: entry.uri,
    waveform: CARD_WAVE,
    uploadStatus: 'uploading',
  };
}

function mergeServerAndPendingRecordings(serverItems: RecordingItem[], currentItems: RecordingItem[]) {
  const pendingItems = currentItems.filter(item => item.uploadStatus);
  const serverIds = new Set(serverItems.map(item => item.id));
  return [...pendingItems.filter(item => !serverIds.has(item.id)), ...serverItems];
}

// =====================================================
// 波形组件
// =====================================================

function Waveform({
  data,
  color = Palette.placeholder,
  barWidth = 2,
}: {
  data: number[];
  color?: string;
  barWidth?: number;
}) {
  return (
    <View style={styles.waveform}>
      {data.map((height, index) => (
        <View
          key={index}
          style={[styles.waveformBar, { width: barWidth, height, backgroundColor: color }]}
        />
      ))}
    </View>
  );
}

// =====================================================
// 已完成录音卡片
// =====================================================

function RecordingCard({
  item,
  onPlay,
  onShare,
  onMore,
  playing,
}: {
  item: RecordingItem;
  onPlay: () => void;
  onShare: () => void;
  onMore: () => void;
  playing: boolean;
}) {
  return (
    <View style={styles.card}>
      {/* 标题区域 */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeading}>
          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="headline" style={styles.cardTitle}>
              {item.title}
            </Text>

            {item.uploadStatus ? (
              <View style={styles.statusBadge}>
                <Text dynamicTypeRamp="caption1" style={styles.statusBadgeLabel}>上传中…</Text>
              </View>
            ) : (
              <View style={styles.statusBadge}>
                <Text dynamicTypeRamp="caption1" style={styles.statusBadgeLabel}>已转文字</Text>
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

            <Text dynamicTypeRamp="footnote" style={styles.metaText}>•</Text>

            <Text dynamicTypeRamp="footnote" style={styles.metaText}>
              {item.quality}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onMore}
          accessibilityRole="button"
          accessibilityLabel="更多录音操作"
          style={({ pressed }) => [styles.moreButton, pressed && styles.moreButtonPressed]}
          hitSlop={8}
        >
          <Ionicons
            name="ellipsis-vertical"
            size={18}
            color={Palette.placeholder}
          />
        </Pressable>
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
            color={Palette.subtleForeground}
          />
        </Pressable>

        <View style={styles.cardWaveform}>
          <Waveform data={item.waveform} />
        </View>

        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel="分享录音"
          style={({ pressed }) => [styles.shareButton, pressed && styles.pressedFade]}
        >
          <Ionicons
            name="share-outline"
            size={17}
            color={Palette.placeholder}
          />
        </Pressable>
      </View>
    </View>
  );
}

// =====================================================
// 录音底部弹层
// =====================================================

function RecordingSheet({
  visible,
  isRecording,
  isStopping,
  seconds,
  waveHeights,
  onStop,
}: {
  visible: boolean;
  isRecording: boolean;
  isStopping: boolean;
  seconds: number;
  waveHeights: number[];
  onStop: () => void;
}) {
  const elapsed = formatTime(seconds);

  return (
    <BottomSheet visible={visible}>
      <BottomSheetScrollView
        automaticallyAdjustContentInsets={false}
        alwaysBounceVertical={false}
        contentContainerStyle={styles.sheetContent}
      >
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

        <View style={styles.specs}>
          <View style={styles.specItem}>
            <Ionicons name="stats-chart-outline" size={15} color={Palette.mutedForeground} accessible={false} />
            <Text dynamicTypeRamp="footnote" style={styles.metaText}>48.0 kHz</Text>
          </View>
          <View style={styles.specItem}>
            <Ionicons name="mic-outline" size={15} color={Palette.mutedForeground} accessible={false} />
            <Text dynamicTypeRamp="footnote" style={styles.metaText}>智能降噪开启</Text>
          </View>
        </View>
      </BottomSheetScrollView>

      <DarkButton
        size="large"
        label={isStopping ? '正在保存到本机…' : '停止并保存'}
        leadingIcon="stop"
        disabled={isStopping}
        onPress={onStop}
        style={styles.stopButton}
      />
    </BottomSheet>
  );
}

// =====================================================
// 录音页面
// =====================================================

export default function RecordingPage() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    topic?: string;
    recordingId?: string | string[];
  }>();

  const topic =
    typeof params.topic === 'string' ? params.topic : '语音记录';
  const recordingIdParam = Array.isArray(params.recordingId) ? params.recordingId[0] : params.recordingId;
  const recordingId = recordingIdParam?.trim();
  const recordingSessionId = recordingId && /^\d+$/.test(recordingId) ? Number(recordingId) : null;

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
  const [recordingPhase, setRecordingPhase] = useState<'idle' | 'starting' | 'active' | 'stopping'>('idle');
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [sessionLoadState, setSessionLoadState] = useState<SessionLoadState | null>(null);
  const [sessionRetry, setSessionRetry] = useState(0);
  const currentSessionLoadState = sessionLoadState?.sessionId === recordingId ? sessionLoadState : null;
  const sessionLoading = Boolean(recordingId && (!currentSessionLoadState || currentSessionLoadState.status === 'loading'));
  const sessionLoadError = currentSessionLoadState?.status === 'error' ? currentSessionLoadState.message : null;
  const [waveHeights, setWaveHeights] = useState(REST_WAVE);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [recordingControlsHeight, setRecordingControlsHeight] = useState(160);
  const { reduceMotion } = useGlassAccessibility();
  const recordingInProgress = recordingPhase !== 'idle';
  const sheetVisible = recordingPhase === 'active' || recordingPhase === 'stopping';
  const animateWaveform = isRecording && sheetVisible && !reduceMotion;

  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const stopInProgressRef = useRef(false);
  const uploadsInFlightRef = useRef(new Set<string>());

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

  const refreshSessionRecordings = useCallback(async () => {
    if (!recordingId) return;
    const session = await getRecordingSessionDetail(recordingId);
    if (!Array.isArray(session.fragments)) throw new Error('录音详情未返回片段数据。');
    const serverItems = mapSessionToRecordings(session);
    setRecordings(current => mergeServerAndPendingRecordings(serverItems, current));
    setSessionLoadState({ sessionId: recordingId, status: 'loaded' });
  }, [recordingId]);

  useEffect(() => {
    if (!recordingSessionId || !recordingId) return;
    let active = true;
    void Promise.all([
      getRecordingSessionDetail(recordingId),
      loadPendingRecordings(recordingSessionId),
    ])
      .then(([session, pendingEntries]) => {
        if (!active) return;
        if (!Array.isArray(session.fragments)) throw new Error('录音详情未返回片段数据。');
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
  }, [recordingId, recordingSessionId, sessionRetry]);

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
    if (!recordingSessionId) return;
    if (uploadsInFlightRef.current.has(item.id)) return;
    uploadsInFlightRef.current.add(item.id);

    try {
      while (true) {
        try {
          const entries = await loadPendingRecordings(recordingSessionId);
          let entry = entries.find(pending => pending.id === item.id);
          if (!entry) {
            entry = {
              id: item.id,
              sessionId: recordingSessionId,
              title: item.title,
              recordedAt: item.recordedAt,
              durationMillis: item.durationMillis,
              sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
              uri: item.uri,
            };
          }
          const result = await processPendingRecordingUpload(entry);
          if (!result.fragment) throw new Error('上传流程未返回录音片段。');
          await removePendingRecording(item.id, item.uri);
          const serverItem = mapFragmentToRecording(result.fragment, topic);
          setRecordings(current => {
            const remainingServerItems = current.filter(recording => !recording.uploadStatus && recording.id !== serverItem.id);
            const remainingPendingItems = current.filter(recording => recording.uploadStatus && recording.id !== item.id);
            return [...remainingPendingItems, serverItem, ...remainingServerItems];
          });
          try {
            await refreshSessionRecordings();
          } catch (refreshError) {
            console.error('录音上传成功后刷新会话详情失败：', refreshError);
          }
          break;
        } catch (error) {
          console.warn('录音后台任务暂时无法继续，将自动重试。', error);
          await new Promise<void>(resolve => setTimeout(resolve, 60_000));
        }
      }
    } finally {
      uploadsInFlightRef.current.delete(item.id);
    }
  }, [recordingSessionId, refreshSessionRecordings, topic]);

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
          id: localId,
          title: topic,
          time: formatRecordedAt(recordedAt),
          recordedAt,
          duration: formatDuration(durationMillis),
          durationMillis,
          quality: '48 kHz',
          uri,
          waveform: CARD_WAVE,
          uploadStatus: recordingSessionId ? 'uploading' : undefined,
        };

        if (recordingSessionId) {
          try {
            await savePendingRecording({
              id: localId,
              sessionId: recordingSessionId,
              title: topic,
              recordedAt,
              durationMillis,
              sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
              uri,
            }, uri);
          } catch (storageError) {
            console.error('保存待上传录音队列失败：', storageError);
          }
        }
        setRecordings(previous => [
          newRecording,
          ...previous,
        ]);
        setRecordingPhase('idle');
        setWaveHeights(REST_WAVE);
        stopInProgressRef.current = false;
        if (recordingSessionId) {
          void uploadRecording({ ...newRecording, uploadStatus: 'uploading' });
        }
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
  }, [recordingPhase, recorder, recorderState.durationMillis, recordingSessionId, topic, uploadRecording]);

  useEffect(() => {
    if (recordingPhase === 'active' && recorderState.durationMillis >= MAX_RECORDING_DURATION_MS) {
      const timeout = setTimeout(() => void stopRecording(), 0);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [recordingPhase, recorderState.durationMillis, stopRecording]);

  // 播放与暂停
  const playRecording = async (item: RecordingItem) => {
    try {
      if (playingId === item.id && playerRef.current) {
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
      setPlayingId(item.id);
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

  const removeRecording = (item: RecordingItem) => {
    if (item.uploadStatus === 'uploading') return;
    if (playingId === item.id) {
      playerRef.current?.remove();
      playerRef.current = null;
      setPlayingId(null);
    }

    setRecordings(previous => previous.filter(record => record.id !== item.id));
  };

  // 更多操作
  const showMoreActions = (item: RecordingItem) => {
    Alert.alert(
      '',
      undefined,
      [
        {
          text: '分享',
          onPress: () => shareRecording(item),
        },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => removeRecording(item),
        },
        {
          text: '取消',
          style: 'cancel',
        },
      ]
    );
  };

  // 返回
  const handleBack = () => {
    router.back();
  };

  const handleOpenMedia = () => {
    if (recordingInProgress) {
      Alert.alert('提示', '请先结束当前录音。');
      return;
    }

    const recording = recordings[0];
    router.push({
      pathname: '/recorder/publish',
      params: {
        topic,
        ...(recording?.uri ? {
          recordingUri: recording.uri,
          duration: recording.duration,
          recordingId: recording.id,
          sessionId: recordingSessionId ? String(recordingSessionId) : undefined,
        } : {}),
      },
    });
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle="dark-content"
      />

      <View style={styles.screen}>
        {/* ================================= */}
        {/* 顶部导航 */}
        {/* ================================= */}

        <View style={styles.header}>
          <GlassBackToolbar title="记录" onBack={handleBack} />

          <GlassToolbar accessibilityLabel="录音工具栏" style={styles.toolbar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="添加照片或视频"
              onPress={handleOpenMedia}
              style={({ pressed }) => [styles.toolbarButton, pressed && styles.toolbarButtonPressed]}
            >
              <Ionicons name="images-outline" size={24} color={Palette.foreground} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="更多操作"
              style={({ pressed }) => [styles.toolbarButton, pressed && styles.toolbarButtonPressed]}
            >
              <Ionicons name="ellipsis-horizontal" size={24} color={Palette.foreground} />
            </Pressable>
          </GlassToolbar>
        </View>

        {/* ================================= */}
        {/* 页面主体 */}
        {/* ================================= */}

        <View style={styles.body}>

          {/* 已完成录音列表 */}
          <ScrollView
            style={styles.fill}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.listContent,
              // 留出浮动控制区及间距，让最后一条录音可以滚动到按钮上方。
              { paddingBottom: recordingControlsHeight + 24 },
            ]}
          >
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
              <>
                <View style={styles.listHeader}>
                  <Text dynamicTypeRamp="caption1" style={styles.countText}>共 {recordings.length} 条</Text>
                </View>
                <View style={styles.cardList}>
                  {recordings.map(item => (
                    <RecordingCard
                      key={item.id}
                      item={item}
                      playing={playingId === item.id}
                      onPlay={() => playRecording(item)}
                      onShare={() => shareRecording(item)}
                      onMore={() => showMoreActions(item)}
                    />
                  ))}
                </View>
              </>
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
                onPress={startRecording}
                disabled={recordingInProgress}
                accessibilityLabel="开始录音"
                surfaceStyle={styles.recordButton}
              >
                <Ionicons
                  name="mic"
                  size={34}
                  color={Palette.foreground}
                  accessible={false}
                />
              </GlassPressable>
            </View>

          </View>
        </View>

        {/* ================================= */}
        {/* 录音弹层 */}
        {/* ================================= */}

        <RecordingSheet
          visible={sheetVisible}
          isRecording={isRecording}
          isStopping={recordingPhase === 'stopping'}
          seconds={seconds}
          waveHeights={animateWaveform ? waveHeights : REST_WAVE}
          onStop={stopRecording}
        />

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: SCREEN_BACKGROUND },

  waveform: { height: 24, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 3, overflow: 'hidden' },
  waveformBar: { borderRadius: 4 },

  card: { width: '100%', padding: 20, borderRadius: 24, backgroundColor: Palette.surface },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardHeading: { minWidth: 0, flex: 1, gap: 4 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardTitle: { ...Typography.headline, flex: 1, color: Palette.foreground },
  statusBadge: {
    flexShrink: 0,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: Palette.muted,
    borderColor: Palette.border,
  },
  statusBadgeLabel: { ...Typography.caption1, color: Palette.mutedForeground },
  metaText: { ...Typography.footnote, color: Palette.mutedForeground },
  metaDuration: { ...Typography.footnoteEmphasized, color: Palette.foreground },
  moreButton: { height: 44, width: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  moreButtonPressed: { backgroundColor: Palette.muted },
  playbackRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: 12,
  },
  playButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, backgroundColor: Palette.muted },
  cardWaveform: { flex: 1, overflow: 'hidden', opacity: 0.7 },
  shareButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center' },
  pressedFade: { opacity: DIMMED_OPACITY },

  sheetContent: { gap: 12, paddingTop: 12, paddingBottom: 4 },
  elapsed: { ...Typography.largeTitle, fontVariant: ['tabular-nums'], color: Palette.foreground, textAlign: 'center' },
  sheetWaveform: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: Palette.muted,
  },
  sheetWaveBar: { width: 3, borderRadius: 4, backgroundColor: Palette.accent },
  sheetWaveBarIdle: { backgroundColor: Palette.accentMuted },
  specs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 20, rowGap: 8 },
  specItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stopButton: { flexShrink: 0 },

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
  toolbarButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  toolbarButtonPressed: { backgroundColor: 'rgba(23, 23, 23, 0.1)' },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  listContent: { flexGrow: 1 },
  listStatus: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 32 },
  loadingText: { ...Typography.body, color: Palette.mutedForeground },
  errorText: { ...Typography.body, textAlign: 'center', color: Palette.destructive },
  listHeader: {
    marginBottom: 16,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  countText: { ...Typography.caption1, color: Palette.mutedForeground },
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
});
