import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import type { RecordingQueue } from '@/services/recording-queue';
import type { SavedRecording } from '@/services/recording-task';
import { getRecordingPeriodSessions, getRecordingSessions } from '@/services/recordingService';
import type { RecordingPeriod } from '@/types/recording';
import { getCachedTopicTag, getCachedTopicTags, resolveTopicTags } from '@/services/topicService';
import { groupHistoryRows, historyView, resolveHistorySessions, type HistoryPage } from './recording-history';
import { useRecordingSnapshot } from './recording-sync';
import { recordingInPeriod } from './recording-period';

const PAGE_SIZE = 10;

export function useRecordingHistory(queue: RecordingQueue, period?: RecordingPeriod) {
  const snapshot = useRecordingSnapshot(queue);
  const { offline, needsLogin, ready, loadError } = snapshot;
  const [cloud, setCloud] = useState<HistoryPage | null>(null);
  const [saved, setSaved] = useState<SavedRecording[]>([]);
  const [topicTags, setTopicTags] = useState(getCachedTopicTags);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);
  const canLoad = !offline && !needsLogin && (ready || loadError);
  const { year, month } = period ?? {};
  const filteredSnapshot = useMemo(() => year == null ? snapshot : {
    ...snapshot,
    entries: snapshot.entries.filter(entry => recordingInPeriod(entry.recordedAt, { year, month })),
  }, [snapshot, year, month]);
  const filteredSaved = useMemo(() => year == null ? saved :
    saved.filter(entry => recordingInPeriod(entry.recordedAt, { year, month })), [saved, year, month]);
  const history = useMemo(() => historyView(filteredSnapshot, cloud, filteredSaved, loadFailed),
    [filteredSnapshot, cloud, filteredSaved, loadFailed]);
  const sections = useMemo(() => (history ? groupHistoryRows(history.rows) : []), [history]);

  const loadPage = useCallback(async (page = 1, keepPages = false) => {
    if (!canLoad || (page > 1 && loadingRef.current)) return;
    loadingRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoadingMore(page > 1);
    setLoadFailed(false);
    try {
      const response = year == null
        ? await getRecordingSessions(page, PAGE_SIZE)
        : await getRecordingPeriodSessions({ year, month }, page, PAGE_SIZE);
      if (requestId !== requestIdRef.current) return;
      const pendingEntries = queue.getSnapshot().entries.filter(entry =>
        year == null || recordingInPeriod(entry.recordedAt, { year, month }));
      const [items, resolvedTags] = await Promise.all([
        resolveHistorySessions(response, pendingEntries),
        resolveTopicTags(
          [...response.items.map(item => item.topic_id), ...pendingEntries.map(entry => entry.topicId)],
          queue.ownerId,
        ),
      ]);
      if (requestId !== requestIdRef.current) return;
      setTopicTags(resolvedTags);
      setCloud(current => {
        if (!current || (page === 1 && !keepPages)) {
          return { sessions: items, page: response.page, total: response.total };
        }
        const sessions = new Map(current.sessions.map(session => [session.session_id, session]));
        for (const item of items) sessions.set(item.session_id, item);
        return { sessions: [...sessions.values()], page: Math.max(current.page, response.page), total: response.total };
      });
      const refreshed = new Map(items.map(item => [item.session_id, item]));
      setSaved(current => current.filter(entry => {
        const session = refreshed.get(entry.sessionId);
        return !session?.fragment_count || session.assetIds?.has(entry.assetId) === false;
      }));
    } catch {
      if (requestId === requestIdRef.current) setLoadFailed(true);
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [canLoad, queue, year, month]);

  useFocusEffect(useCallback(() => {
    setTopicTags(getCachedTopicTags());
    void loadPage();
    let refreshTimer: ReturnType<typeof setTimeout>;
    const unsubscribe = queue.onSaved(entry => {
      // 本地任务出队后，保留这段的计数，直到云端汇总更新。
      setSaved(current => [...current, entry]);
      requestIdRef.current++;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void loadPage(1, true), 250);
    });
    return () => {
      unsubscribe();
      clearTimeout(refreshTimer);
      requestIdRef.current++;
      loadingRef.current = false;
    };
  }, [loadPage, queue]));

  function loadMore() {
    if (cloud && history?.hasMore && !loadFailed) void loadPage(cloud.page + 1);
  }

  function topicTagFor(topicId: number | null) {
    if (topicId != null) return topicTags.get(topicId) ?? getCachedTopicTag(topicId);
  }

  return {
    history, sections, offline, needsLogin, loadError, loadFailed, canLoad, loadingMore,
    reload: () => void loadPage(), loadMore, topicTagFor,
  };
}
