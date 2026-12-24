import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { RecordingQueue } from '@/services/recording-queue';
import { getRecordingPeriodGroups } from '@/services/recordingService';
import type { RecordingGroupBy, RecordingPeriodGroupsResponse } from '@/types/recording';
import { useRecordingSnapshot } from './recording-sync';

const PAGE_SIZE = 20;

export function useRecordingPeriodGroups(queue: RecordingQueue, groupBy: RecordingGroupBy) {
  const { offline, needsLogin } = useRecordingSnapshot(queue);
  const [data, setData] = useState<RecordingPeriodGroupsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const request = useRef(0);
  const busy = useRef(false);
  const load = useCallback(async (page = 1) => {
    if (offline || needsLogin || (page > 1 && busy.current)) return;
    const id = ++request.current;
    busy.current = true;
    setLoadingMore(page > 1);
    setFailed(false);
    try {
      const result = await getRecordingPeriodGroups(groupBy, page, PAGE_SIZE);
      if (id !== request.current) return;
      setData(previous => page === 1 || !previous ? result : {
        ...result, items: [...previous.items, ...result.items],
      });
    } catch {
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) {
        busy.current = false;
        setLoadingMore(false);
      }
    }
  }, [groupBy, offline, needsLogin]);

  useFocusEffect(useCallback(() => {
    void load();
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = queue.onSaved(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 250);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
      request.current++;
      busy.current = false;
    };
  }, [load, queue]));

  const hasMore = !!data && data.items.length < data.total;
  return {
    data, failed, offline, needsLogin, loadingMore, hasMore,
    reload: () => void load(),
    loadMore: () => { if (data && hasMore && !failed) void load(data.page + 1); },
  };
}
