import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pollTryOnPreview } from '../src/features/try-on/preview-polling.ts';

const queued = { preview_id: 42, status: 'queued', preview_url: null };
const ready = { ...queued, status: 'succeeded', preview_url: 'preview.webp' };

test('创建时已成功或失败都不再查询', async () => {
  const { signal } = new AbortController();
  assert.equal(await pollTryOnPreview(ready, assert.fail, signal), ready.preview_url);
  const failed = { ...queued, status: 'failed', error_code: 'NO_RESULT' };
  await assert.rejects(pollTryOnPreview(failed, assert.fail, signal), /换装失败：NO_RESULT/);
});

test('每两秒按创建时的 ID 查询，拿到预览地址才完成', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ids = [];
  const result = pollTryOnPreview(queued, async id => {
    ids.push(id);
    return ids.length === 1 ? { ...ready, preview_id: 99, preview_url: null } : ready;
  }, new AbortController().signal);
  t.mock.timers.tick(1999);
  await setImmediate();
  assert.deepEqual(ids, []);
  t.mock.timers.tick(1);
  await setImmediate();
  assert.deepEqual(ids, [42]);
  t.mock.timers.tick(2000);
  assert.equal(await result, ready.preview_url);
  assert.deepEqual(ids, [42, 42]);
});

test('创建响应迟到或等待中取消，都不再发起查询', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const controller = new AbortController();
  const pending = pollTryOnPreview(queued, assert.fail, controller.signal);
  controller.abort();
  assert.equal(await pending, null);
  assert.equal(await pollTryOnPreview(queued, assert.fail, controller.signal), null);
});

test('查询中取消后忽略迟到的成功和失败状态', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const response of [ready, { ...queued, status: 'failed' }]) {
    const controller = new AbortController();
    const request = Promise.withResolvers();
    const getPreview = t.mock.fn(() => request.promise);
    const pending = pollTryOnPreview(queued, getPreview, controller.signal);
    t.mock.timers.tick(2000);
    await setImmediate();
    assert.equal(getPreview.mock.callCount(), 1);
    controller.abort();
    request.resolve(response);
    assert.equal(await pending, null);
  }
});

test('最多查询 60 次，并处理第 60 次返回的预览', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const last of [queued, ready]) {
    let requests = 0;
    const getPreview = async () => ++requests === 60 ? last : queued;
    const result = pollTryOnPreview(queued, getPreview, new AbortController().signal);
    for (let i = 0; i < 60; i += 1) {
      t.mock.timers.tick(2000);
      await setImmediate();
    }
    assert.equal(await result, last.preview_url);
    assert.equal(requests, 60);
  }
});
