import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';

import type { RecordingQueue } from '@/services/recording-queue';
import { deleteRecordingFragment } from '@/services/recordingService';
import type { RecordingItem } from '@/types/recording';
import { confirmDiscard } from '@/utils/confirm-discard';
import { fragmentSyncStatus } from './recording-model';
import { startRecordingPlayback } from './recording-playback';
import type { useRecordingSession } from './use-recording-session';

type SessionActions = Pick<ReturnType<typeof useRecordingSession>, 'sessionId' | 'resolveUri' | 'markDeleted'>;

export function useRecordingActions(queue: RecordingQueue, { sessionId, resolveUri, markDeleted }: SessionActions) {
  const playerRef = useRef<ReturnType<typeof startRecordingPlayback> | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());

  const releasePlayer = useCallback(() => {
    playerRef.current?.remove();
    playerRef.current = null;
  }, []);

  useEffect(() => releasePlayer, [releasePlayer]);

  function stopPlayback() {
    releasePlayer();
    setPlayingId(null);
  }

  function togglePlayback(item: RecordingItem) {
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
  }

  async function share(item: RecordingItem) {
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
      await Sharing.shareAsync(download?.uri ?? uri, { mimeType: 'audio/m4a', dialogTitle: '分享' });
    } catch {
      Alert.alert('暂时无法分享录音', '请稍后重试。');
    } finally {
      if (download?.exists) download.delete();
    }
  }

  async function remove(item: RecordingItem) {
    if (item.uploadStatus || fragmentSyncStatus(item) === 'uploading') {
      Alert.alert('删除失败', '录音正在上传，请上传完成后再删除。');
      return;
    }
    if (deletingIds.has(item.local_id)) return;

    const ownerSessionId = item.session_id ?? sessionId;
    const fragmentId = item.fragment_id;
    if (!ownerSessionId || !fragmentId) {
      Alert.alert('删除失败', '无法获取录音片段或会话信息。');
      return;
    }

    setDeletingIds(previous => new Set(previous).add(item.local_id));
    try {
      await deleteRecordingFragment(ownerSessionId, fragmentId);
      if (playerRef.current?.id === item.local_id) stopPlayback();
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
  }

  function confirmRemove(item: RecordingItem, title: string) {
    confirmDiscard({
      title: `删除“${title}”？`,
      message: '删除后无法恢复。',
      discardLabel: '删除',
      keepLabel: '关闭',
      onDiscard: () => void remove(item),
    });
  }

  function retry(item: RecordingItem) {
    void queue.retry(item.local_id).catch(() => Alert.alert('暂时无法重试'));
  }

  return { playingId, deletingIds, togglePlayback, stopPlayback, share, confirmRemove, retry };
}
