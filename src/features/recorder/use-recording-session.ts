import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import type { RecordingQueue, RecordingSnapshot } from '@/services/recording-queue';
import { getRecordingSessionDetail } from '@/services/recordingService';
import type { RecordingItem } from '@/types/recording';
import {
  belongsToSession,
  mapSavedEntry,
  mapSessionToRecordings,
  mergeServerAndPendingRecordings,
  sessionRecordings,
} from './recording-model';
import { resolveRecordingUri } from './recording-playback';
import {
  getSessionItems, openSessionItems, removeSessionItem, subscribeSessionItems, updateSessionItems,
} from './recording-session-items';

export interface RecordingSessionProps {
  queue: RecordingQueue;
  snapshot: RecordingSnapshot;
  recordingId: number | null;
  localId?: string;
  topic: string;
  topicId: number | null;
}

export function useRecordingSession({ queue, snapshot, recordingId, localId, topicId }: RecordingSessionProps) {
  // 只在打开页面时选择一次草稿。最后一段上传成功后仍继续使用同一个会话。
  const [localSessionId] = useState(() => {
    if (recordingId) return `session:${recordingId}`;
    if (localId) return localId;
    // 只有指定话题时才自动续接草稿，自由录音始终开启独立会话。
    if (topicId == null) return randomUUID();
    const draft = [...snapshot.entries].reverse().find(entry => entry.topicId === topicId);
    return draft?.localSessionId ?? randomUUID();
  });
  const sessionId = recordingId ?? snapshot.sessionIds.get(localSessionId) ?? null;
  const readItems = () => getSessionItems(sessionId);
  const serverItems = useSyncExternalStore(subscribeSessionItems, readItems, readItems);
  const [noteCreatedAt, setNoteCreatedAt] = useState(() =>
    snapshot.entries.find(item => belongsToSession(item, sessionId, localSessionId))?.recordedAt ??
      (sessionId ? null : new Date().toISOString()),
  );
  const [loading, setLoading] = useState(Boolean(sessionId));
  const [loadFailed, setLoadFailed] = useState(false);
  const requestId = useRef(0);

  useEffect(() => sessionId ? openSessionItems(sessionId) : undefined, [sessionId]);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    if (!sessionId || snapshot.offline || snapshot.needsLogin) {
      setLoading(false);
      return null;
    }
    setLoading(true);
    try {
      const session = await getRecordingSessionDetail(sessionId);
      if (session.session_id !== sessionId || !Array.isArray(session.fragments)) throw new Error();
      const items = mapSessionToRecordings(session);
      if (requestId.current === id) {
        setNoteCreatedAt(current => session.created_at ?? current);
        updateSessionItems(sessionId, (current, removed) => mergeServerAndPendingRecordings(items, current, removed));
        setLoadFailed(false);
      }
      return items;
    } catch {
      if (requestId.current === id) setLoadFailed(true);
      return null;
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, [sessionId, snapshot.offline, snapshot.needsLogin]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { requestId.current++; };
  }, [refresh]));

  useEffect(() => queue.onSaved(entry => {
    if (!belongsToSession(entry, sessionId, localSessionId)) return;
    updateSessionItems(entry.sessionId, current => {
      const existing = current.find(item => item.fragment_id === entry.fragmentId);
      if (!existing) return [...current, mapSavedEntry(entry)];
      return current.map(item => item === existing ? { ...item, local_id: entry.id } : item);
    });
  }), [queue, localSessionId, sessionId]);

  // 待传条目只取最新队列快照，详情请求永远不能把旧的待传列表写回页面。
  const recordings = useMemo(
    () => sessionRecordings(serverItems, snapshot, sessionId, localSessionId),
    [snapshot, serverItems, localSessionId, sessionId],
  );

  function resolveUri(item: RecordingItem, forceRefresh = false) {
    return resolveRecordingUri(item, refresh, forceRefresh);
  }

  function markDeleted(fragmentId: number) {
    if (sessionId) removeSessionItem(sessionId, fragmentId);
  }

  return { recordings, localSessionId, sessionId, noteCreatedAt, loading, loadFailed, refresh, resolveUri, markDeleted };
}
