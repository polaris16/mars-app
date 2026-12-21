import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register('./recording-platform.mjs', import.meta.url);
const { filterTopics, initialTopicFeed, topicFeedReducer: reduce } = await import('@/features/home/topic-feed');

const topic = (id, fields) => ({ topic_id: id, title: `话题 ${id}`, ...fields });
const ids = state => filterTopics(state.items, state.filter).map(item => item.topic_id);

function loaded(state, items, total, pageSize = 2) {
  return reduce(state, {
    type: 'loaded',
    request: state.load,
    response: { items, page: state.load.page, page_size: pageSize, total },
  });
}

test('首屏和分页都按话题 ID 去重，重复条目更新内容但不改变排序和翻页进度', () => {
  const first = loaded(initialTopicFeed, [topic(1), topic(1)], 4);
  assert.deepEqual(ids(first), [1]);
  const more = reduce(first, { type: 'loadMore' });
  assert.deepEqual(more.load, { status: 'loadingMore', page: 2 });
  assert.equal(reduce(more, { type: 'loadMore' }), more);

  const last = loaded(more, [topic(2), topic(1, { session_id: 42 })], 4);
  assert.deepEqual(ids(last), [1, 2]);
  assert.equal(last.items[0].session_id, 42);
  assert.equal(first.items[0].session_id, undefined);
  assert.equal(last.nextPage, null);
  assert.equal(reduce(last, { type: 'loadMore' }), last);
});

test('下拉刷新取代翻页，旧请求的成功或失败都不能改变新请求，即使页码相同', () => {
  const first = loaded(initialTopicFeed, [topic(1), topic(2)], 5);
  const more = reduce(first, { type: 'loadMore' });
  const refresh = reduce(more, { type: 'refresh' });
  assert.deepEqual(refresh.load, { status: 'refreshing', page: 1 });
  assert.equal(refresh.items, first.items);
  assert.equal(reduce(refresh, { type: 'refresh' }), refresh);
  assert.equal(reduce(refresh, { type: 'loadMore' }), refresh);

  const refreshed = loaded(refresh, [topic(5), topic(6)], 3);
  assert.deepEqual(ids(refreshed), [5, 6]);
  const next = reduce(refreshed, { type: 'loadMore' });
  for (const state of [refresh, refreshed, next]) {
    assert.equal(reduce(state, { type: 'failed', request: more.load }), state);
    assert.equal(reduce(state, { type: 'loaded', request: more.load, response: { items: [topic(3)] } }), state);
  }
  assert.deepEqual(ids(loaded(next, [topic(7)], 3)), [5, 6, 7]);
});

test('首屏未完成时切换分类，无匹配只自动补一页，仍可手动找到后面的亲友点题', () => {
  const family = reduce(initialTopicFeed, { type: 'filter', filter: 'family' });
  assert.equal(family.load, initialTopicFeed.load);
  const searching = loaded(family, [topic(1), topic(2)], 6);
  assert.deepEqual(searching.load, { status: 'loadingMore', page: 2 });
  const partial = loaded(searching, [topic(3), topic(4)], 6);
  assert.deepEqual(ids(partial), []);
  assert.equal(partial.load.status, 'idle');
  assert.equal(partial.nextPage, 3);

  const last = loaded(reduce(partial, { type: 'loadMore' }), [
    topic(5, { category: 'family_prompt' }),
    topic(6, { source_kind: 'family_prompt' }),
  ], 6);
  assert.deepEqual(ids(last), [5, 6]);
  assert.deepEqual(ids(reduce(last, { type: 'filter', filter: 'inspiration' })), [1, 2, 3, 4]);
  assert.deepEqual(ids(reduce(last, { type: 'filter', filter: 'all' })), [1, 2, 3, 4, 5, 6]);
});

test('切换筛选不重复请求，响应按最新分类显示；刷新保留筛选并从第一页重新查找', () => {
  const first = loaded(initialTopicFeed, [topic(1), topic(2)], 4);
  const family = reduce(first, { type: 'filter', filter: 'family' });
  assert.equal(family.load.page, 2);
  const ideas = reduce(family, { type: 'filter', filter: 'inspiration' });
  assert.equal(ideas.load, family.load);
  const result = loaded(ideas, [topic(3, { category: 'family_prompt' }), topic(4)], 4);
  assert.deepEqual(ids(result), [1, 2, 4]);
  const refresh = reduce(result, { type: 'refresh' });
  const updated = loaded(refresh, [topic(5, { category: 'family_prompt' }), topic(6, { category: 'family_prompt' })], 3);
  assert.equal(updated.filter, 'inspiration');
  assert.equal(updated.load.page, 2);
  assert.deepEqual(ids(loaded(updated, [topic(7)], 3)), [7]);
});

test('没有总数时按页长判断结尾，短页或空页停止加载，重新加载从第一页开始', () => {
  const first = loaded(initialTopicFeed, [topic(1), topic(2)]);
  const next = reduce(first, { type: 'loadMore' });
  assert.equal(loaded(next, [topic(3)]).nextPage, null);
  assert.equal(loaded(next, [], 12).nextPage, null);
  const empty = loaded(initialTopicFeed, [], 0);
  const reload = reduce(empty, { type: 'reload' });
  assert.deepEqual(reload.load, { status: 'loading', page: 1 });
  assert.equal(reduce(reload, { type: 'failed', request: reload.load }).load.status, 'error');
});
