import { homeTopicTagOf, type HomeTopicTag } from '@/services/topicService';
import type { RecommendedTopicsResponse, TopicItem } from '@/types/topic';

export const TOPIC_PAGE_SIZE = 10;
export type TopicFilter = 'all' | HomeTopicTag;
export const topicLabels: Record<TopicFilter, string> = {
  all: '全部',
  family: '亲友点题',
  inspiration: '灵感话题',
};

type PageRequest = {
  status: 'loading' | 'refreshing' | 'loadingMore';
  page: number;
};

type TopicFeed = {
  filter: TopicFilter;
  items: TopicItem[];
  nextPage: number | null;
  load: PageRequest | { status: 'idle' } | { status: 'error' };
};

type FeedAction =
  | { type: 'filter'; filter: TopicFilter }
  | { type: 'refresh' | 'reload' | 'loadMore' }
  | { type: 'loaded'; request: PageRequest; response: RecommendedTopicsResponse }
  | { type: 'failed'; request: PageRequest };

export const initialTopicFeed: TopicFeed = {
  filter: 'all',
  items: [],
  nextPage: null,
  load: { status: 'loading', page: 1 },
};

export function filterTopics(items: TopicItem[], filter: TopicFilter) {
  return filter === 'all' ? items : items.filter(item => homeTopicTagOf(item) === filter);
}

function loadMore(state: TopicFeed): TopicFeed {
  if (state.load.status !== 'idle' || state.nextPage === null) return state;
  return { ...state, load: { status: 'loadingMore', page: state.nextPage } };
}

// 筛选的是已加载的目录。切换分类或重载后最多自动补一页，避免空分类拉完整个目录。
function fillEmptyFilter(state: TopicFeed) {
  if (state.filter === 'all' || state.items.some(item => homeTopicTagOf(item) === state.filter)) {
    return state;
  }
  return loadMore(state);
}

function mergePage(state: TopicFeed, page: number, response: RecommendedTopicsResponse): TopicFeed {
  const { items, page_size: pageSize, total } = response;
  const byId = new Map<number, TopicItem>();
  if (page > 1) {
    for (const topic of state.items) byId.set(topic.topic_id, topic);
  }
  for (const topic of items) byId.set(topic.topic_id, topic);

  // 分页进度取决于服务端返回的原始页，不受筛选和去重影响。
  const size = pageSize > 0 ? pageSize : TOPIC_PAGE_SIZE;
  const hasMore = items.length >= size && (!Number.isFinite(total) || page * size < total);
  const next: TopicFeed = {
    filter: state.filter,
    items: [...byId.values()],
    nextPage: hasMore ? page + 1 : null,
    load: { status: 'idle' },
  };
  return page === 1 ? fillEmptyFilter(next) : next;
}

export function topicFeedReducer(state: TopicFeed, action: FeedAction): TopicFeed {
  switch (action.type) {
    case 'filter':
      if (action.filter === state.filter) return state;
      return fillEmptyFilter({ ...state, filter: action.filter });
    case 'loadMore':
      return loadMore(state);
    case 'refresh':
    case 'reload':
      if (state.load.status === 'loading' || state.load.status === 'refreshing') return state;
      return { ...state, load: { status: action.type === 'refresh' ? 'refreshing' : 'loading', page: 1 } };
    case 'loaded':
      return state.load === action.request ? mergePage(state, action.request.page, action.response) : state;
    case 'failed':
      return state.load === action.request ? { ...state, load: { status: 'error' } } : state;
  }
}
