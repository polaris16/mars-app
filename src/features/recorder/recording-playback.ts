import { createAudioPlayer } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { getPendingRecordingBlob } from '@/services/pending-recordings';
import type { RecordingItem } from '@/types/recording';

class PlaybackError extends Error {}

export async function resolveRecordingUri(
  item: RecordingItem,
  refresh: () => Promise<RecordingItem[] | null>,
  forceRefresh = false,
) {
  if (item.uploadStatus) {
    if (!item.uri) throw new PlaybackError('找不到本地录音文件。');
    return item.uri;
  }
  const expiresAt = item.source_asset?.url_expires_at;
  if (!forceRefresh && item.uri && (!expiresAt || Date.parse(expiresAt) > Date.now() + 5000)) {
    return item.uri;
  }
  const items = await refresh();
  if (!items) throw new PlaybackError('未能刷新录音链接，请检查网络和登录状态后重试。');
  const uri = items.find(record => record.fragment_id === item.fragment_id)?.uri;
  if (!uri) throw new PlaybackError('云端暂未提供这段录音的播放链接，请稍后重试。');
  return uri;
}

function discardDownload(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    // 缓存可由系统回收，清理失败不应影响下一段播放。
  }
}

async function downloadRecording(uri: string, item: RecordingItem, signal: AbortSignal) {
  const extension = item.source_asset?.filename?.match(/\.(m4a|mp3|webm|wav|aac|ogg)$/i)?.[1] ?? 'm4a';
  const file = new File(Paths.cache, `playback-${randomUUID()}.${extension}`);
  try {
    await File.downloadFileAsync(uri, file, { signal });
    if (!file.size) throw new PlaybackError('云端录音文件为空。');
    return file;
  } catch (error) {
    discardDownload(file);
    if (error instanceof PlaybackError) throw error;
    const status = String(error).match(/(?:status:?\s+|HTTP\s+)(\d{3})\b/i)?.[1];
    if (status === '404') throw new PlaybackError('云端找不到这段录音文件。');
    if (status === '401' || status === '403') throw new PlaybackError('云端拒绝了这段录音的访问请求，请稍后重试。');
    throw new PlaybackError('未能下载这段录音，请稍后重试。');
  }
}

/** 每次选中一段录音对应一次播放请求，切换录音或退出页面时一并取消。 */
export function startRecordingPlayback(
  item: RecordingItem,
  ownerId: string,
  resolveUri: (item: RecordingItem, forceRefresh: boolean) => Promise<string>,
  onEnd: (error?: string) => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  let player: ReturnType<typeof createAudioPlayer> | undefined;
  let download: File | undefined;
  let blobUrl: string | undefined;
  let paused = false;
  let retried = false;

  function releasePlayer() {
    const previous = player;
    player = undefined;
    previous?.remove();
  }

  function remove() {
    if (signal.aborted) return;
    controller.abort();
    releasePlayer();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    if (download) discardDownload(download);
  }

  function finish(message?: string) {
    if (signal.aborted) return;
    remove();
    onEnd(message);
  }

  function playerFailed() {
    if (signal.aborted) return;
    if (item.uploadStatus) return finish('无法读取本地录音文件。');
    if (retried) {
      return finish(download ? '录音已下载，但无法播放，可能已损坏或格式不受支持。' : '更新链接后仍无法播放，请稍后重试。');
    }
    // 下载链接可能提前失效，或存储服务不支持播放器的分段请求。只重试一次。
    retried = true;
    releasePlayer();
    void load();
  }

  async function load() {
    let uri: string;
    try {
      uri = await resolveUri(item, retried);
      if (signal.aborted) return;
      if (uri.startsWith('pending-recording://')) {
        const blob = await getPendingRecordingBlob(ownerId, item.local_id);
        if (signal.aborted) return;
        if (!blob) throw new PlaybackError('找不到本地录音文件。');
        blobUrl = URL.createObjectURL(blob);
        uri = blobUrl;
      } else if (retried && Platform.OS !== 'web') {
        download = await downloadRecording(uri, item, signal);
        if (signal.aborted) return discardDownload(download);
        uri = download.uri;
      }
    } catch (error) {
      return finish(error instanceof PlaybackError ? error.message : '暂时无法读取这段录音。');
    }

    try {
      const current = createAudioPlayer(uri);
      player = current;
      current.addListener('playbackStatusUpdate', status => {
        if (player !== current) return;
        if (status.error) playerFailed();
        else if (status.didJustFinish) finish();
      });
      if (!paused) current.play();
    } catch {
      playerFailed();
    }
  }

  void load();
  return {
    id: item.local_id,
    remove,
    setPaused(value: boolean) {
      paused = value;
      try {
        if (paused) player?.pause();
        else player?.play();
      } catch {
        playerFailed();
      }
    },
  };
}
