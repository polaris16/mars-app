import { ApiError, get } from '@/platform/http';
import type { RecommendedTopicsResponse, TopicItem } from '@/types/topic';

export type HomeTopicTag = 'family' | 'inspiration';

export const isFamilyTopic = (topic: Pick<TopicItem, 'category' | 'source_kind'>) =>
  topic.category === 'family_prompt' || topic.source_kind === 'family_prompt';

export const homeTopicTagOf = (topic: Pick<TopicItem, 'category' | 'source_kind'>): HomeTopicTag =>
  isFamilyTopic(topic) ? 'family' : 'inspiration';

const topicTagCache = new Map<number, HomeTopicTag>();
const catalogLoadedOwners = new Set<string>();
const missingTopicIdsByOwner = new Map<string, Set<number>>();

function rememberTopics(items: readonly TopicItem[] | undefined) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (typeof item?.topic_id === 'number') {
      topicTagCache.set(item.topic_id, homeTopicTagOf(item));
    }
  }
}

export function getCachedTopicTag(topicId: number | null | undefined): HomeTopicTag | undefined {
  return typeof topicId === 'number' ? topicTagCache.get(topicId) : undefined;
}

export function getCachedTopicTags(): ReadonlyMap<number, HomeTopicTag> {
  return new Map(topicTagCache);
}

export async function getRecommendedTopics(
  page: number = 1,
  pageSize: number = 10,
  signal?: AbortSignal,
): Promise<RecommendedTopicsResponse> {
  const response = await get<RecommendedTopicsResponse>(
    `/api/topics/recommended?page=${page}&page_size=${pageSize}&mode=catalog`,
    { signal },
  );
  if (!Array.isArray(response?.items)) throw new ApiError('未能读取推荐话题');
  if (!signal?.aborted) rememberTopics(response.items);
  return response;
}

export async function getAllCatalogTopics(): Promise<RecommendedTopicsResponse> {
  const response = await get<RecommendedTopicsResponse>(
    '/api/topics/recommended?mode=catalog&paginate=false'
  );
  rememberTopics(response?.items);
  return response;
}

export async function getTopicDetail(topicId: number): Promise<TopicItem> {
  const topic = await get<TopicItem>(`/api/topics/${encodeURIComponent(String(topicId))}`);
  if (typeof topic?.topic_id === 'number') {
    topicTagCache.set(topic.topic_id, homeTopicTagOf(topic));
  }
  return topic;
}

/** 批量补齐录音历史里话题对应的首页标签（亲友点题 / 灵感话题）；未命中时由调用方回退为「说两句」。 */
export async function resolveTopicTags(
  topicIds: Iterable<number | null | undefined>,
  ownerId: string,
): Promise<ReadonlyMap<number, HomeTopicTag>> {
  const missing = missingTopicIdsByOwner.get(ownerId) ?? new Set<number>();
  missingTopicIdsByOwner.set(ownerId, missing);

  const uniqueIds = new Set<number>();
  for (const id of topicIds) {
    if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) uniqueIds.add(id);
  }
  const unresolved = () => [...uniqueIds].filter(id => !topicTagCache.has(id) && !missing.has(id));

  if (unresolved().length > 0 && !catalogLoadedOwners.has(ownerId)) {
    try {
      await getAllCatalogTopics();
      catalogLoadedOwners.add(ownerId);
    } catch {
      // 目录拉取失败不阻断列表展示，后续逐项或下次刷新时继续补查。
    }
  }

  const remaining = unresolved();
  for (let i = 0; i < remaining.length; i += 4) {
    await Promise.all(remaining.slice(i, i + 4).map(async id => {
      try {
        await getTopicDetail(id);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          missing.add(id);
        }
      }
    }));
  }

  return new Map(topicTagCache);
}
