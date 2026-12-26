import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';

import type { RecordingQueue } from '@/services/recording-queue';
import type { RecordingDraft } from '@/services/recording-task';
import { confirmDiscard } from '@/utils/confirm-discard';
import { MAX_RECORDING_DURATION_MS, RECORDING_SAMPLE_RATE_HZ, recordingSaveErrorMessage } from './recording-model';

export type RecordingPhase = 'idle' | 'starting' | 'preparing' | 'active' | 'stopping' | 'saveFailed' | 'discarding' | 'limitReached';

type CaptureOptions = {
  queue: RecordingQueue;
  sessionId: number | null;
  localSessionId: string;
  topicId: number | null;
  topic: string;
};

export function useRecordingCapture({ queue, sessionId, localSessionId, topicId, topic }: CaptureOptions) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: 'document' });
  const { isRecording, durationMillis } = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<RecordingPhase>('idle');
  const [stoppedSeconds, setStoppedSeconds] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const startedAt = useRef('');
  const unsaved = useRef<RecordingDraft | null>(null);

  // 手动停止、录满自动停止和确认放弃可能发生在同一帧，必须同步检查最新阶段。
  const currentPhase = useRef(phase);
  const transition = useCallback((next: RecordingPhase) => {
    currentPhase.current = next;
    setPhase(next);
  }, []);

  async function start() {
    const current = currentPhase.current;
    if (current !== 'idle' && current !== 'limitReached') return;
    setSavedId(null);
    // 续录时保持面板打开；首次录音拿到权限后再显示面板。
    transition(current === 'limitReached' ? 'preparing' : 'starting');
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        transition('idle');
        Alert.alert('麦克风权限', '请在系统设置中允许应用访问麦克风。');
        return;
      }

      transition('preparing');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = new Date().toISOString();
      transition('active');
    } catch {
      transition('idle');
      Alert.alert('无法开始录音', '请检查麦克风和存储空间后重试。');
    }
  }

  const stop = useCallback(async () => {
    if (currentPhase.current !== 'active' && currentPhase.current !== 'saveFailed') return;
    transition('stopping');
    try {
      // 重试只重新入队，复用同一份文件与任务 ID。
      if (!unsaved.current) {
        const duration = recorder.getStatus().durationMillis || durationMillis;
        setStoppedSeconds(Math.floor(duration / 1000));
        await recorder.stop();
        if (!recorder.uri) throw new Error('录音文件不可用。');
        unsaved.current = {
          id: randomUUID(),
          sessionId,
          localSessionId,
          topicId,
          title: topic,
          recordedAt: startedAt.current,
          durationMillis: duration,
          sampleRateHz: RECORDING_SAMPLE_RATE_HZ,
          uri: recorder.uri,
        };
      }
      // 只等待本地保存，不等待网络上传。
      await queue.enqueue(unsaved.current);
      setSavedId(unsaved.current.id);
      const reachedLimit = unsaved.current.durationMillis >= MAX_RECORDING_DURATION_MS;
      if (Platform.OS === 'web') URL.revokeObjectURL(unsaved.current.uri);
      unsaved.current = null;
      transition(reachedLimit ? 'limitReached' : 'idle');
    } catch (error) {
      if (unsaved.current) {
        if (__DEV__) console.warn('录音保存失败：', error);
        setSaveError(recordingSaveErrorMessage(error));
        transition('saveFailed');
      } else {
        transition(recorder.getStatus().isRecording ? 'active' : 'idle');
        Alert.alert('录音未保存', '无法取得录音文件，请重试。');
      }
    }
  }, [transition, recorder, durationMillis, topic, topicId, localSessionId, sessionId, queue]);

  useEffect(() => {
    if (phase !== 'active' || durationMillis < MAX_RECORDING_DURATION_MS) return;
    const timeout = setTimeout(() => void stop(), 0);
    return () => clearTimeout(timeout);
  }, [phase, durationMillis, stop]);

  const discard = useCallback(async () => {
    // 确认框打开期间仍可录满并自动保存。此时不能再删除该文件。
    if (currentPhase.current !== 'active' && currentPhase.current !== 'saveFailed') return;
    transition('discarding');
    try {
      if (!unsaved.current) await recorder.stop();
      const uri = unsaved.current?.uri ?? recorder.uri;
      if (uri && Platform.OS !== 'web') {
        const audioFile = new File(uri);
        if (audioFile.exists) audioFile.delete();
      }
      if (uri && Platform.OS === 'web') URL.revokeObjectURL(uri);
      unsaved.current = null;
      transition('idle');
    } catch {
      transition(unsaved.current ? 'saveFailed' : 'active');
      Alert.alert('未能放弃这段录音', '请重试。');
    }
  }, [recorder, transition]);

  const close = useCallback(() => {
    const current = currentPhase.current;
    if (current === 'limitReached') {
      transition('idle');
      return;
    }
    if (current !== 'active' && current !== 'saveFailed') return;
    confirmDiscard({
      title: '放弃这段录音？',
      message: '已录制的内容不会保存。',
      discardLabel: '放弃录音',
      keepLabel: current === 'saveFailed' ? '保留' : '继续录音',
      onDiscard: () => void discard(),
    });
  }, [discard, transition]);

  // 原生录音器停止后会清零，保存及重试期间仍显示刚录完的时长。
  const seconds = phase === 'stopping' || phase === 'saveFailed'
    ? stoppedSeconds
    : Math.floor((durationMillis || 0) / 1000);

  return {
    phase,
    inProgress: phase !== 'idle' && phase !== 'limitReached',
    visible: phase !== 'idle' && phase !== 'starting',
    isRecording: phase === 'active' && isRecording,
    seconds: phase === 'preparing' ? 0 : seconds,
    saveError: phase === 'saveFailed' ? saveError : null,
    /** 本页刚录完并保存的一段录音，与列表条目的 `local_id` 对应。再次点录音时清空，放弃那次录音也不恢复。 */
    savedId,
    start,
    stop,
    close,
  };
}
