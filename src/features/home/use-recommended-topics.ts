import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useReducer } from 'react';

import { getRecommendedTopics } from '@/services/topicService';
import { redirectToError } from '@/utils/redirect-to-error';
import { filterTopics, initialTopicFeed, TOPIC_PAGE_SIZE, topicFeedReducer, type TopicFilter } from './topic-feed';

export function useRecommendedTopics() {
  const [{ filter, items, load, nextPage }, dispatch] = useReducer(topicFeedReducer, initialTopicFeed);
  const topics = useMemo(() => filterTopics(items, filter), [items, filter]);

  // 刷新替换分页请求；离开首页取消请求，返回时只继续未完成的那一页。
  useFocusEffect(useCallback(() => {
    if (load.status === 'idle') return;
    if (load.status === 'error') {
      redirectToError();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    void getRecommendedTopics(load.page, TOPIC_PAGE_SIZE, signal).then(
      response => {
        if (!signal.aborted) dispatch({ type: 'loaded', request: load, response });
      },
      () => {
        if (!signal.aborted) dispatch({ type: 'failed', request: load });
      },
    );
    return () => controller.abort();
  }, [load]));

  const selectFilter = useCallback((filter: TopicFilter) => dispatch({ type: 'filter', filter }), []);
  const refresh = useCallback(() => dispatch({ type: 'refresh' }), []);
  const reload = useCallback(() => dispatch({ type: 'reload' }), []);
  const loadMore = useCallback(() => dispatch({ type: 'loadMore' }), []);

  return { filter, topics, status: load.status, hasMore: nextPage !== null, selectFilter, refresh, reload, loadMore };
}
