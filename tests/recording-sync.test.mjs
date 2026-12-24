import assert from 'node:assert/strict';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';
import { db, File, files, Paths, Platform, players } from './recording-platform.mjs';

register('./recording-platform.mjs', import.meta.url);
const { RecordingQueue } = await import('@/services/recording-queue');
const { recordingStore } = await import('@/services/pending-recordings');
const { uploadFileToOss } = await import('@/services/oss-utils');
const { resolveRecordingUri, startRecordingPlayback } = await import('@/features/recorder/recording-playback');
const { formatHistoryTime, groupHistoryRows, historyView, resolveHistorySessions } = await import('@/features/recorder/recording-history');
const {
  fragmentSyncStatus, homeRecordingParams, mapPendingEntry, mapSavedEntry, mapSessionToRecordings,
  mergeServerAndPendingRecordings, parseRecordingParams, recordingHistory, recordingHistoryParams, recordingSaveErrorMessage, sessionRecordings,
} = await import('@/features/recorder/recording-model');
const {
  getSessionItems, openSessionItems, removeSessionItem, subscribeSessionItems, updateSessionItems,
} = await import('@/features/recorder/recording-session-items');

const root = Paths.document.uri;
const flush = () => new Promise(resolve => setImmediate(resolve));
const receipt = { status: 200, headers: { ETag: 'uploaded' }, body: '' };

function draft(n) {
  const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const uri = `${root}Audio/${n}.m4a`;
  files.set(uri, 'audio');
  return {
    id, localSessionId: 'local', sessionId: null, title: '记录美好',
    recordedAt: new Date(Date.UTC(2026, 0, 1, 1, n)).toISOString(),
    durationMillis: 1200, sampleRateHz: 44100, uri,
  };
}

await recordingStore.load('0');
beforeEach(async t => {
  files.clear();
  players.length = 0;
  await db.execAsync('DELETE FROM recordings');
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 1, 1) });
});

async function open(t, { owner = '10', token = 'token-A', offline = false } = {}) {
  const queue = new RecordingQueue(owner, token);
  t.after(() => queue.stop());
  queue.setOnline(!offline);
  await queue.start();
  assert.ok(queue.getSnapshot().ready);
  return queue;
}

// 默认模拟真实的 batch / batch-complete 响应结构，可单独注入任一阶段的故障。
function server(t) {
  const assetIds = new Map();
  const api = {
    calls: [], uploads: [],
    reply: (call, response) => response,
    upload: () => receipt,
  };
  File.upload = (uri, options) => {
    api.uploads.push({ uri, options });
    return api.upload(uri, options);
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    const call = { path: new URL(url).pathname.split('/').at(-1), body, token: options.headers.Authorization };
    api.calls.push(call);
    const { client_file_id, asset_id } = body.items[0];
    if (!assetIds.has(client_file_id)) assetIds.set(client_file_id, assetIds.size + 101);
    const expires = new Date(Date.now() + 600_000).toISOString();
    const item = call.path === 'batch' ? {
      client_file_id, status: 'upload_required', asset_id: assetIds.get(client_file_id),
      bucket: 'bucket', object_key: `audio/${client_file_id}`, expires_at: expires,
      authorization: {
        type: 'sts', endpoint: 'https://oss.test.invalid', Expiration: expires, required_headers: {},
        AccessKeyId: 'access', AccessKeySecret: 'secret', SecurityToken: 'temporary',
      },
    } : { client_file_id, status: 'saved', asset_id, fragment_id: asset_id + 100 };
    const response = await api.reply(call, { session_id: 77, topic_id: body.topic_id ?? null, items: [item] });
    return response instanceof Response ? response : Response.json(response);
  });
  return api;
}

test('首页反复点「说两句」每次都是空白会话，不接续同步失败的自由录音', async t => {
  const previous = {
    ...draft(1), title: '记录美好', recordedAt: '2026-12-18T10:00:00Z',
    ownerId: '10', clientFileId: 'previous', stage: 'authorize', failure: '本地录音文件不存在或为空。',
  };
  await recordingStore.save([previous]);
  const queue = await open(t, { offline: true });
  for (const n of [2, 3]) {
    const params = homeRecordingParams();
    assert.equal(params.topic, '自由记录');
    assert.ok(params.localSessionId);
    assert.equal(params.recordingId, undefined);
    assert.equal(params.topicId, undefined);
    assert.deepEqual(sessionRecordings([], queue.getSnapshot(), null, params.localSessionId), []);
    await queue.enqueue({ ...draft(n), title: params.topic, localSessionId: params.localSessionId });
  }
  assert.equal(queue.getSnapshot().entries.length, 3);
  const { rows } = historyView(queue.getSnapshot(), null, [], false);
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map(row => row.key)).size, 3);
  assert.equal(rows.filter(row => row.title === '自由记录').length, 2);
  assert.equal(rows[0].localSessionId, previous.localSessionId);
});

test('同话题的不同项目不合并，同项目的本地片段计入段数、时长、最新时间，状态只在详情显示', () => {
  const sessions = [
    { session_id: 77, topic_id: 5, topic_title: '我的家乡', fragment_count: 1, duration_ms: 2000,
      last_recorded_at: '2026-01-01T00:00:00Z' },
    { session_id: 88, topic_id: 5, title: '第二次录音', fragment_count: 0, duration_ms: 0,
      created_at: '2026-01-02T00:00:00Z' },
  ];
  const first = { ...draft(1), sessionId: 77, localSessionId: 'first' };
  const snapshot = {
    offline: false, needsLogin: false, uploadingIds: new Set([first.id]),
    entries: [
      first,
      { ...draft(2), sessionId: 77, localSessionId: 'second', failure: '上传失败' },
      { ...draft(3), sessionId: 88, localSessionId: 'session:77' },
      { ...draft(4), sessionId: null, title: '记录美好', failure: '本地录音文件不存在或为空。' },
    ],
  };
  const rows = recordingHistory(sessions, snapshot.entries);
  assert.deepEqual(rows.map(row => row.sessionId), [null, 88, 77]);
  assert.deepEqual(rows[2], {
    key: 'session:77', sessionId: 77, topicId: 5, title: '我的家乡', count: 3, duration: 4400,
    recordedAt: snapshot.entries[1].recordedAt,
  });
  assert.equal(rows[1].recordedAt, snapshot.entries[2].recordedAt);
  assert.deepEqual(recordingHistoryParams(rows[2]), { topic: '我的家乡', recordingId: '77', topicId: '5' });
  const remote = mapSessionToRecordings({
    ...sessions[0], fragments: [{
      fragment_id: 31, session_id: 77, recorded_at: sessions[0].last_recorded_at,
      source_asset: { asset_id: 1, upload_status: 'uploaded', duration_ms: 2000 },
    }],
  });
  const items = sessionRecordings(remote, snapshot, rows[2].sessionId, 'session:77');
  assert.deepEqual(items.map(item => item.local_id), [snapshot.entries[1].id, snapshot.entries[0].id, 'fragment-31']);
  assert.deepEqual(items.map(fragmentSyncStatus), ['failed', 'uploading', undefined]);
  assert.equal(items[0].uploadError, '上传失败');
  assert.equal(sessionRecordings([], snapshot, 88, 'session:88').length, 1);
  assert.equal(sessionRecordings([], { ...snapshot, needsLogin: true }, 88, 'session:88')[0].uploadStatus, 'paused');
});

test('在线首屏等两端就绪，离线和云端失败时能从历史打开本地项目，分页只看云端数', async t => {
  const queue = await open(t, { offline: true });
  await queue.enqueue(draft(1));
  await queue.enqueue(draft(2));
  const local = queue.getSnapshot();
  const online = { ...local, offline: false };
  const cloud = { sessions: [{
    session_id: 41, title: '云端项目', fragment_count: 2, duration_ms: 2500, created_at: '2026-01-02T00:00:00Z',
  }], total: 2, page: 1 };
  assert.equal(historyView(online, null, [], false), null);
  assert.equal(historyView({ ...online, ready: false }, cloud, [], false), null);
  const offline = historyView(local, cloud, [], false);
  assert.deepEqual(historyView(online, null, [], true), offline);
  assert.equal(offline.total, 1);
  assert.equal(offline.hasMore, false);
  const [row] = offline.rows;
  assert.equal(row.count, 2);
  assert.equal(row.duration, 2400);
  const params = recordingHistoryParams(row);
  assert.deepEqual(params, { topic: '记录美好', localSessionId: 'local' });
  assert.equal(sessionRecordings([], local, null, params.localSessionId).length, 2);
  const combined = historyView(online, cloud, [], false);
  assert.equal(combined.total, 3);
  assert.equal(combined.hasMore, true);
  assert.deepEqual(combined.rows.map(item => item.title), ['云端项目', '记录美好']);
  assert.equal(combined.rows[0].recordedAt, cloud.sessions[0].created_at);
});

test('云端 3 段加本地 2 段：确认响应迟到时只核对相关项目，云端已入账的素材不再累加', async t => {
  const session = {
    session_id: 77, title: '说两句', fragment_count: 3, duration_ms: 3000, last_recorded_at: '2026-01-01T00:00:00Z',
  };
  const entries = [
    { ...draft(1), sessionId: 77, stage: 'complete', assetId: 101 },
    { ...draft(2), sessionId: 77, stage: 'upload', assetId: 102 },
  ];
  const [before] = recordingHistory([session], entries);
  assert.equal(before.count, 5);
  assert.equal(before.duration, 5400);
  const detail = t.mock.fn(async () => ({
    ...session, fragment_count: 4, duration_ms: 4200,
    fragments: [{ fragment_id: 201, source_asset: { asset_id: 101 } }],
  }));
  const sessions = await resolveHistorySessions({
    page: 1, total: 2, items: [session, { ...session, session_id: 99 }],
  }, entries, detail);
  assert.equal(detail.mock.callCount(), 1);
  assert.equal(detail.mock.calls[0].arguments[0], 77);
  const rows = recordingHistory(sessions, entries);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], before);
  assert.equal(rows[1].count, 3);
  assert.deepEqual(recordingHistory(sessions, [entries[1]])[0], before);
});

test('本地续录的项目不在云端第一页时补查一次，不按标题合并；详情不可用仍可打开本机片段', async t => {
  const entries = [draft(1), draft(2)].map(item => ({ ...item, sessionId: 77, stage: 'authorize' }));
  const page = {
    page: 1, total: 3, items: [{ session_id: 99, title: '记录美好', fragment_count: 1, duration_ms: 1200 }],
  };
  const detail = t.mock.fn(async id => ({
    session_id: id, title: '记录美好', fragment_count: 3, duration_ms: 3000, fragments: [],
  }));
  const sessions = await resolveHistorySessions(page, entries, detail);
  assert.equal(detail.mock.callCount(), 1);
  const rows = recordingHistory(sessions, entries);
  assert.deepEqual(rows.map(row => [row.sessionId, row.count]), [[77, 5], [99, 1]]);
  const fallback = await resolveHistorySessions(page, entries, async () => { throw new Error('offline'); });
  const [local] = recordingHistory(fallback, entries);
  assert.equal(local.count, 2);
  assert.equal(recordingHistoryParams(local).recordingId, '77');
});

test('服务端未同步片段显示同步状态，不因此变成本机上传任务', () => {
  for (const [upload_status, expected] of [['pending', 'uploading'], ['uploading', 'uploading'], ['failed', 'failed'], ['uploaded', undefined]]) {
    const [item] = mapSessionToRecordings({ fragments: [{
      fragment_id: 1, session_id: 77, source_asset: { asset_id: 1, upload_status },
    }] });
    assert.equal(fragmentSyncStatus(item), expected);
    assert.equal(item.uploadStatus, undefined);
  }
});

test('推荐话题仍使用原话题和已有会话编号', () => {
  const topic = { title: '我的家乡', topic_id: 5, session_id: 42 };
  assert.deepEqual(homeRecordingParams(topic), { topic: topic.title, topicId: '5', recordingId: '42' });
  assert.deepEqual(homeRecordingParams({ ...topic, session_id: null }), { topic: topic.title, topicId: '5' });
});

test('录音入口解析首页和历史参数，区分已有项目与本地草稿', () => {
  const topic = { title: '我的家乡', topic_id: 5, session_id: 42 };
  assert.deepEqual(parseRecordingParams(homeRecordingParams(topic)), {
    topic: topic.title, topicId: 5, recordingId: 42, localId: undefined,
  });
  const local = { title: '说两句', topicId: null, sessionId: null, localSessionId: 'draft' };
  assert.deepEqual(parseRecordingParams(recordingHistoryParams(local)), {
    topic: '自由记录', topicId: null, recordingId: null, localId: 'draft',
  });
  // 录音页打开录音列表时两种编号都有，已有云端编号就只按它打开。
  assert.deepEqual(parseRecordingParams(recordingHistoryParams({ ...local, sessionId: 42 })), {
    topic: '自由记录', topicId: null, recordingId: 42, localId: undefined,
  });
  assert.deepEqual(parseRecordingParams({ topicId: ['5', '6'], recordingId: '42x' }), {
    topic: '语音记录', topicId: 5, recordingId: null, localId: undefined,
  });
});

test('历史列表按本地日期分组：跨年仍显示昨天，同月相邻记录保持顺序', () => {
  const now = new Date(2026, 0, 1, 12);
  const yesterday = new Date(2025, 11, 31, 23, 50);
  const rows = [
    now.toISOString(), yesterday.toISOString(), new Date(2025, 11, 30).toISOString(),
    new Date(2025, 11, 29).toISOString(), 'invalid', null,
  ].map((recordedAt, key) => ({ key, recordedAt }));
  const sections = groupHistoryRows(rows, now);
  assert.deepEqual(sections.map(section => section.label), ['今天', '昨天', '2025 年 12 月', '其他', '尚未录制']);
  assert.deepEqual(sections[2].items, rows.slice(2, 4));
  assert.equal(formatHistoryTime(rows[1].recordedAt, now), yesterday.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
  assert.equal(formatHistoryTime(null, now), '尚未录制');
  assert.equal(formatHistoryTime('invalid', now), 'invalid');
});

test('离线三段录音重启后只创建一次会话，首段 OSS 未完成时已绑定整组，最多并发两段', async t => {
  const api = server(t);
  const gate = Promise.withResolvers();
  api.upload = () => gate.promise;
  const previous = await open(t, { offline: true });
  const drafts = [draft(1), draft(2), draft(3)];
  await Promise.all(drafts.map(item => previous.enqueue(item)));
  assert.equal(api.calls.length, 0);
  previous.stop();

  const queue = await open(t, { offline: true });
  const [localRow] = historyView(queue.getSnapshot(), null, [], false).rows;
  assert.equal(localRow.count, 3);
  assert.equal(localRow.sessionId, null);
  const fragments = sessionRecordings([], queue.getSnapshot(), null, 'local');
  assert.deepEqual(fragments.map(fragmentSyncStatus), ['waiting', 'waiting', 'waiting']);
  const unsubscribe = queue.subscribe(() => {});
  unsubscribe(); // 页面卸载不停止应用级队列
  const saved = [];
  queue.onSaved(item => saved.push(item));
  queue.setOnline(true);
  await flush();
  assert.equal(api.uploads.length, 2);
  const bound = await recordingStore.load('10');
  assert.deepEqual(bound.map(entry => entry.sessionId), [77, 77, 77]);
  const emptyPage = { sessions: [], page: 1, total: 0 };
  const [boundRow] = historyView(queue.getSnapshot(), emptyPage, [], false).rows;
  assert.equal(boundRow.key, localRow.key);
  assert.equal(boundRow.count, 3);
  assert.deepEqual(recordingHistoryParams(boundRow), { topic: '记录美好', recordingId: '77' });
  const syncing = sessionRecordings([], queue.getSnapshot(), 77, 'session:77');
  assert.deepEqual(syncing.map(fragmentSyncStatus), ['waiting', 'uploading', 'uploading']);
  assert.deepEqual(bound.map(entry => entry.stage), ['upload', 'upload', 'authorize']);
  assert.doesNotMatch(JSON.stringify(bound), /AccessKeySecret|SecurityToken|token-A/);
  gate.resolve(receipt);
  await flush();

  assert.equal(saved.length, 3);
  assert.deepEqual(new Set(saved.map(item => item.clientFileId)), new Set(drafts.map(item => item.id)));
  assert.equal(api.uploads.length, 3);
  assert.equal(files.size, 0);
  assert.deepEqual(await recordingStore.load('10'), []);
  assert.deepEqual(historyView(queue.getSnapshot(), emptyPage, saved, false).rows, [boundRow]);
  const synced = { page: 1, total: 1, sessions: [{
    session_id: 77, fragment_count: 3, title: '记录美好', duration_ms: 3600, last_recorded_at: drafts[2].recordedAt,
  }] };
  const syncedView = historyView(queue.getSnapshot(), synced, [], false);
  assert.equal(syncedView.rows.length, 1);
  assert.equal(syncedView.rows[0].key, localRow.key);
  assert.equal(syncedView.rows[0].count, 3);
  await queue.enqueue(draft(4));
  await flush();
  assert.deepEqual(api.calls.filter(c => c.path === 'batch').map(c => c.body.session_id), [undefined, 77, 77, 77]);
});

test('应用升级更换文档目录后仍能读取和上传之前的本地录音', async t => {
  const api = server(t);
  const queue = await open(t, { offline: true });
  const item = draft(1);
  await queue.enqueue(item);
  queue.stop();
  Paths.document.uri = 'file:///new-container/Documents/';
  t.after(() => { Paths.document.uri = root; });
  const moved = `${Paths.document.uri}Audio/1.m4a`;
  files.set(moved, files.get(item.uri));
  files.delete(item.uri);
  const restored = await open(t);
  await flush();
  assert.equal(api.uploads[0].uri, moved);
  assert.deepEqual(restored.getSnapshot().entries, []);
  assert.equal(files.size, 0);
});

test('iOS 录音 URI 使用 /private/var 别名时复用文档中的原文件，重新加载仍能读取', async t => {
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.clear();
  Paths.document.uri = 'file:///var/mobile/App/Documents/ExponentExperienceData/%2540demo%252Fmars/';
  t.after(() => { Paths.document.uri = root; });
  const uri = `${Paths.document.uri}ExpoAudio/recording-1.m4a`;
  files.set(uri, 'audio');
  item.uri = uri.replace('/var/', '/private/var/');
  await queue.enqueue(item);
  assert.equal(queue.getSnapshot().entries[0].uri, uri);
  assert.equal((await recordingStore.load('10'))[0].uri, uri);
  assert.deepEqual([...files.keys()], [uri]);
});

test('Expo Go 项目目录与录音器的文档目录不同时，从实际录音地址保存，重启后仍可上传', async t => {
  const api = server(t);
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.clear();
  const documents = 'file:///var/mobile/App/Documents/';
  Paths.document.uri = `${documents}ExponentExperienceData/%2540demo%252Fmars/`;
  t.after(() => { Paths.document.uri = root; });
  const relative = 'ExpoAudio/recording-12345678-1234-4123-8123-123456789ABC.m4a';
  item.uri = `${documents}${relative}`;
  files.set(item.uri, 'new audio');
  await queue.enqueue(item);
  queue.stop();

  const expected = Paths.document.uri + relative;
  assert.deepEqual([...files], [[expected, 'new audio']]);
  assert.equal((await recordingStore.load('10'))[0].uri, expected);
  await open(t);
  await flush();
  assert.equal(api.uploads[0].uri, expected);
  assert.equal(files.size, 0);
});

test('Expo Go 项目名编码不同，按录音器的唯一文件名找到当前项目内的录音', async t => {
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.clear();
  Paths.document.uri = 'file:///var/mobile/App/Documents/ExponentExperienceData/%2540demo%252Fmars/';
  t.after(() => { Paths.document.uri = root; });
  const uri = `${Paths.document.uri}ExpoAudio/recording-12345678-1234-4123-8123-123456789ABC.m4a`;
  item.uri = uri.replace('%2540demo%252Fmars', '@demo%2Fmars');
  files.set(uri, 'audio');
  await queue.enqueue(item);
  assert.equal((await recordingStore.load('10'))[0].uri, uri);
  assert.deepEqual([...files], [[uri, 'audio']]);
});

test('不能把同一 Expo Go 容器内其他项目的文件移入本项目或误用同名文件', async t => {
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.clear();
  Paths.document.uri = 'file:///var/mobile/App/Documents/ExponentExperienceData/%2540demo%252Fmars/';
  t.after(() => { Paths.document.uri = root; });
  const local = `${Paths.document.uri}ExpoAudio/recording-1.m4a`;
  item.uri = local.replace('mars', 'other');
  files.set(item.uri, 'other');
  await assert.rejects(queue.enqueue(item), /不属于当前应用/);
  assert.deepEqual([...files], [[item.uri, 'other']]);
  files.delete(item.uri);
  files.set(local, 'mine');
  await assert.rejects(queue.enqueue(item), /不属于当前应用/);
  assert.deepEqual(await recordingStore.load('10'), []);
});

test('文档目录中的录音缺失或为空时不写入队列，文件就绪后可重试同一份草稿', async t => {
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.delete(item.uri);
  await assert.rejects(queue.enqueue(item), /找不到本地录音文件/);
  files.set(item.uri, '');
  await assert.rejects(queue.enqueue(item), /录音文件为空/);
  assert.deepEqual(await recordingStore.load('10'), []);
  assert.deepEqual(queue.getSnapshot().entries, []);
  files.set(item.uri, 'audio');
  await queue.enqueue(item);
  assert.deepEqual((await recordingStore.load('10')).map(entry => entry.id), [item.id]);
});

test('录音落在缓存时移入文档；数据库写入失败后重试同一段，上传使用新地址', async t => {
  const api = server(t);
  const queue = await open(t, { offline: true });
  const item = draft(1);
  files.clear();
  const cached = `${Paths.cache.uri}Audio/recording-1.m4a`;
  item.uri = cached;
  files.set(cached, 'audio');
  const write = t.mock.method(db, 'runAsync', async () => { throw new Error('SQLITE_BUSY'); });
  await assert.rejects(queue.enqueue(item), /SQLITE_BUSY/);
  write.mock.restore();
  assert.equal(queue.getSnapshot().entries.length, 0);
  assert.equal(files.get(item.uri), 'audio');
  await queue.enqueue(item);
  const [saved] = await recordingStore.load('10');
  assert.ok(saved.uri.startsWith(root));
  assert.equal(queue.getSnapshot().entries[0].uri, saved.uri);
  assert.deepEqual([...files.keys()], [saved.uri]);
  queue.setOnline(true);
  await flush();
  assert.equal(api.uploads[0].uri, saved.uri);
  assert.equal(files.size, 0);
});

test('同名文件不能让应用目录外的录音误入队或覆盖原文件', async t => {
  const queue = await open(t, { offline: true });
  const item = draft(1);
  const unrelated = 'file:///other/Audio/1.m4a';
  files.set(unrelated, 'other');
  await assert.rejects(queue.enqueue({ ...item, uri: unrelated }), /找不到本地录音文件/);
  assert.equal(files.get(unrelated), 'other');
  assert.equal(files.get(item.uri), 'audio');
  assert.deepEqual(await recordingStore.load('10'), []);
});

test('只有明确的空间或配额错误才提示腾出空间', () => {
  for (const error of [
    Object.assign(new Error('write'), { code: 'ENOSPC' }),
    new Error('database or disk is full'),
    new DOMException('limit reached', 'QuotaExceededError'),
  ]) {
    assert.match(recordingSaveErrorMessage(error), /空间不足/);
  }
  assert.doesNotMatch(recordingSaveErrorMessage(new Error('SQLITE_BUSY')), /空间/);
  assert.doesNotMatch(recordingSaveErrorMessage(new Error('找不到本地录音文件。')), /空间/);
});

function remoteRecording() {
  return {
    local_id: 'fragment-18', fragment_id: 18, uri: 'https://test.invalid/old',
    source_asset: { filename: 'recording.m4a', url_expires_at: new Date(Date.now() + 60_000).toISOString() },
  };
}

test('云端直接播放失败后刷新同一片段的链接，下载再播放，暂停和播完时正确处理缓存', async t => {
  const item = remoteRecording();
  const refresh = t.mock.fn(async () => [
    { ...item, fragment_id: 19 }, { ...item, uri: 'https://test.invalid/new' },
  ]);
  const resolve = (record, force) => resolveRecordingUri(record, refresh, force);
  const download = t.mock.method(File, 'downloadFileAsync');
  const onEnd = t.mock.fn();
  const playback = startRecordingPlayback(item, '10', resolve, onEnd);
  await flush();
  assert.equal(players[0].uri, item.uri);
  assert.ok(players[0].playing);
  assert.equal(refresh.mock.callCount(), 0);
  assert.equal(download.mock.callCount(), 0);
  players[0].playbackStatusUpdate({ error: 'failed' });
  players[0].playbackStatusUpdate({ error: 'duplicate event' });
  playback.setPaused(true);
  await flush();
  assert.equal(refresh.mock.callCount(), 1);
  assert.equal(download.mock.callCount(), 1);
  assert.equal(download.mock.calls[0].arguments[0], 'https://test.invalid/new');
  assert.ok(players[0].removed);
  assert.ok(players[1].uri.startsWith(Paths.cache.uri));
  assert.equal(files.get(players[1].uri), 'audio');
  assert.equal(players[1].playing, false);
  playback.setPaused(false);
  assert.ok(players[1].playing);
  players[1].playbackStatusUpdate({ didJustFinish: true });
  assert.equal(onEnd.mock.callCount(), 1);
  assert.equal(onEnd.mock.calls[0].arguments[0], undefined);
  assert.equal(files.size, 0);
});

test('过期链接先刷新，缺少播放地址和刷新失败给出不同提示', async () => {
  const item = remoteRecording();
  item.source_asset.url_expires_at = new Date(Date.now() - 1000).toISOString();
  assert.equal(await resolveRecordingUri(item, async () => [{ ...item, uri: 'fresh' }]), 'fresh');
  await assert.rejects(resolveRecordingUri(item, async () => [{ ...item, uri: '' }]), /暂未提供/);
  await assert.rejects(resolveRecordingUri(item, async () => null), /未能刷新/);
});

test('Web 直接用新链接重试一次，不调用原生下载，也不循环重试', async t => {
  Platform.OS = 'web';
  t.after(() => { Platform.OS = 'ios'; });
  const download = t.mock.method(File, 'downloadFileAsync');
  const onEnd = t.mock.fn();
  startRecordingPlayback(remoteRecording(), '10', async (item, force) =>
    force ? 'https://test.invalid/new' : item.uri, onEnd);
  await flush();
  players[0].playbackStatusUpdate({ error: 'failed' });
  await flush();
  assert.equal(players[1].uri, 'https://test.invalid/new');
  players[1].playbackStatusUpdate({ error: 'failed' });
  await flush();
  assert.equal(download.mock.callCount(), 0);
  assert.equal(players.length, 2);
  assert.equal(onEnd.mock.callCount(), 1);
  assert.match(onEnd.mock.calls[0].arguments[0], /更新链接后仍无法播放/);
});

test('切换录音时取消下载，迟到的下载结果不会开始播放或留下文件', async t => {
  const item = remoteRecording();
  const gate = Promise.withResolvers();
  const download = t.mock.method(File, 'downloadFileAsync', async (_url, file) => {
    await gate.promise;
    files.set(file.uri, 'audio');
    return file;
  });
  const onEnd = t.mock.fn();
  const playback = startRecordingPlayback(item, '10', async () => item.uri, onEnd);
  await flush();
  players[0].playbackStatusUpdate({ error: 'failed' });
  await flush();
  playback.remove();
  assert.ok(download.mock.calls[0].arguments[2].signal.aborted);
  gate.resolve();
  await flush();
  assert.equal(players.length, 1);
  assert.equal(files.size, 0);
  assert.equal(onEnd.mock.callCount(), 0);
});

test('云端文件不存在时只重试一次，清理未完成的下载；本机录音不触发云端重试', async t => {
  const download = t.mock.method(File, 'downloadFileAsync', async (_url, file) => {
    files.set(file.uri, 'partial');
    throw new Error('response has status: 404');
  });
  const onEnd = t.mock.fn();
  const resolve = async item => item.uri;
  startRecordingPlayback(remoteRecording(), '10', resolve, onEnd);
  await flush();
  players[0].playbackStatusUpdate({ error: 'failed' });
  await flush();
  assert.match(onEnd.mock.calls[0].arguments[0], /云端找不到/);
  assert.equal(files.size, 0);
  const local = mapPendingEntry(draft(1), { offline: true, needsLogin: false, uploadingIds: new Set() });
  startRecordingPlayback(local, '10', resolve, onEnd);
  await flush();
  players[1].playbackStatusUpdate({ error: 'failed' });
  await flush();
  assert.match(onEnd.mock.calls[1].arguments[0], /本地/);
  assert.equal(download.mock.callCount(), 1);
  assert.ok(files.has(local.uri));
});

test('首段授权响应丢失，退避时不能让下一段另开会话', async t => {
  const api = server(t);
  api.reply = (call, response) => {
    if (api.calls.length === 1) throw new TypeError('network');
    return response;
  };
  const queue = await open(t);
  const first = draft(1);
  await Promise.all([queue.enqueue(first), queue.enqueue(draft(2))]);
  await flush();
  t.mock.timers.tick(1999);
  await flush();
  assert.equal(api.calls.length, 1);
  t.mock.timers.tick(1);
  await flush();
  const grants = api.calls.filter(c => c.path === 'batch');
  assert.deepEqual(grants.map(c => c.body.session_id), [undefined, undefined, 77]);
  assert.deepEqual(grants[0].body, grants[1].body);
  assert.equal(grants[1].body.items[0].client_file_id, first.id);
  assert.deepEqual(queue.getSnapshot().entries, []);
});

test('预签名 PUT 响应丢失后，412 交由服务端校验，签名 URL 不写入队列或确认请求', async t => {
  const api = server(t);
  const headers = { 'Content-Type': 'audio/m4a', 'If-None-Match': '*' };
  api.reply = (call, response) => {
    if (call.path === 'batch') {
      response.items[0].authorization = {
        type: 'presigned_put', upload_url: 'https://storage.test.invalid/?sig=temporary', required_headers: headers,
      };
    } else if (api.calls.length === 3) throw new TypeError('lost confirmation');
    return response;
  };
  api.upload = () => {
    if (api.uploads.length === 1) throw new TypeError('lost PUT response');
    return { ...receipt, status: 412 };
  };
  const queue = await open(t);
  await queue.enqueue(draft(1));
  await flush();
  t.mock.timers.tick(2000);
  await flush();
  assert.equal(api.uploads.length, 2);
  assert.equal(api.uploads[0].options.httpMethod, 'PUT');
  assert.equal(api.uploads[0].options.uploadType, 0);
  assert.deepEqual(api.uploads[0].options.headers, headers);
  const entries = await recordingStore.load('10');
  assert.equal(entries[0].stage, 'complete');
  assert.doesNotMatch(JSON.stringify([entries, api.calls]), /sig=temporary/);
  queue.wake();
  await flush();
  assert.deepEqual(api.calls.map(c => c.path), ['batch', 'batch', 'batch-complete', 'batch-complete']);
  assert.deepEqual(queue.getSnapshot().entries, []);
});

test('OSS 临时凭证失效时重新授权，业务授权明确不可重试时保留文件并停止', async t => {
  t.mock.method(console, 'error', () => {});
  const api = server(t);
  const item = draft(1);
  api.upload = () => ({ status: 403, body: '<Code>SecurityTokenExpired</Code>', headers: {} });
  api.reply = (call, response) => {
    if (api.calls.length === 2) {
      response.items = [{
        client_file_id: item.id, status: 'failed', error: { code: 'authorization_expired', retryable: false },
      }];
    }
    return response;
  };
  const queue = await open(t);
  await queue.enqueue(item);
  await flush();
  t.mock.timers.tick(2000);
  await flush();
  queue.wake();
  await flush();
  assert.deepEqual(api.calls.map(c => c.path), ['batch', 'batch']);
  assert.deepEqual(api.calls[0].body.items, api.calls[1].body.items);
  assert.match(queue.getSnapshot().entries[0].failure, /授权已失效/);
  assert.ok(files.has(item.uri));
});

test('Web 上传直接使用本地 Blob，不请求 pending-recording 虚拟地址', async t => {
  Platform.OS = 'web';
  t.after(() => { Platform.OS = 'ios'; });
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(''));
  const audio = new Blob(['audio'], { type: 'audio/webm' });
  await uploadFileToOss(audio, {
    bucket: 'bucket', object_key: 'recording.webm',
    authorization: {
      endpoint: 'https://oss.test.invalid', required_headers: {}, Expiration: new Date(Date.now() + 60_000).toISOString(),
      AccessKeyId: 'id', AccessKeySecret: 'secret', SecurityToken: 'temporary',
    },
  }, audio.type, 'recording.webm');
  assert.equal(request.mock.callCount(), 1);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://bucket.oss.test.invalid/');
  assert.equal(await options.body.get('file').text(), 'audio');
});

test('确认响应丢失：即使音频已不存在，冷启动和前台唤醒也只重发相同确认请求', async t => {
  const api = server(t);
  api.reply = (call, response) => {
    if (api.calls.length === 2) throw new TypeError('lost response');
    return response;
  };
  const queue = await open(t);
  const recording = { ...draft(1), topicId: 60 };
  await queue.enqueue(recording);
  await flush();
  const [pending] = await recordingStore.load('10');
  assert.equal(pending.stage, 'complete');
  assert.equal(pending.uploadReceipt.etag, 'uploaded');
  assert.ok(files.has(recording.uri));
  queue.stop();
  files.delete(recording.uri);
  const restored = await open(t, { token: 'new-token' });
  restored.wake();
  await flush();
  assert.equal(api.uploads.length, 1);
  assert.deepEqual(api.calls.map(c => c.path), ['batch', 'batch-complete', 'batch-complete']);
  assert.deepEqual(api.calls[2].body, api.calls[1].body);
  assert.equal(api.calls[2].body.topic_id, 60);
  assert.equal(api.calls[2].body.items[0].recorded_at, recording.recordedAt);
  assert.equal(api.calls[2].token, 'Bearer new-token');
  assert.deepEqual(restored.getSnapshot().entries, []);
});

test('reused 跳过 OSS，只有匹配且有效的 saved 才能删除本地录音', async t => {
  const api = server(t);
  const recording = draft(1);
  api.reply = (call, response) => {
    const item = response.items[0];
    if (call.path === 'batch') item.status = 'reused';
    else if (api.calls.length === 2) item.client_file_id = 'unrelated';
    else if (api.calls.length === 3) item.fragment_id = 0;
    else if (api.calls.length === 4) item.asset_id++;
    else if (api.calls.length === 5) {
      item.status = 'failed';
      item.error = { retryable: true, message: '稍后重试' };
    }
    if (api.calls.length === 6) return new Response('', { status: 503 });
    if (api.calls.length === 7) return new Response('', { status: 429 });
    return response;
  };
  const queue = await open(t);
  await queue.enqueue(recording);
  for (const delay of [2000, 4000, 8000, 16000, 30000, 30000]) {
    await flush();
    assert.ok(files.has(recording.uri));
    assert.equal(queue.getSnapshot().entries[0].nextAttemptAt, Date.now() + delay);
    t.mock.timers.tick(delay);
  }
  await flush();
  assert.equal(api.uploads.length, 0);
  assert.equal(api.calls.length, 8);
  assert.ok(api.calls.every(c => c.body.items[0].client_file_id === recording.id));
  assert.ok(api.calls.slice(1).every(c => c.path === 'batch-complete' && !c.body.items[0].upload_url));
  assert.equal(files.size, 0);
});

test('HTTP 200 中不可重试的单项失败保留本机文件，手动重试从确认阶段继续', async t => {
  const api = server(t);
  api.reply = (call, response) => {
    if (api.calls.length === 2) {
      response.items[0].status = 'failed';
      response.items[0].error = { code: 'invalid', retryable: false, message: '无法处理此录音' };
    }
    return response;
  };
  const queue = await open(t);
  const item = draft(1);
  await queue.enqueue(item);
  await flush();
  queue.stop();
  const restored = await open(t);
  restored.wake();
  t.mock.timers.tick(60_000);
  await flush();
  assert.equal(restored.getSnapshot().entries[0].failure, '无法处理此录音');
  assert.ok(files.has(item.uri));
  assert.equal(api.calls.length, 2);
  await restored.retry(item.id);
  await flush();
  assert.equal(api.uploads.length, 1);
  assert.deepEqual(api.calls[2].body, api.calls[1].body);
  assert.deepEqual(restored.getSnapshot().entries, []);
});

test('登录过期后暂停，切换账号不读取旧任务，原账号重新登录后恢复', async t => {
  const api = server(t);
  api.reply = (call, response) => api.calls.length === 1 ? new Response('', { status: 401 }) : response;
  const queue = await open(t);
  await queue.enqueue(draft(1));
  await flush();
  assert.ok(queue.getSnapshot().needsLogin);
  queue.wake();
  await flush();
  queue.stop();
  const other = await open(t, { owner: '20', token: 'token-B' });
  assert.deepEqual(other.getSnapshot().entries, []);
  assert.equal(api.calls.length, 1);
  other.stop();
  const restored = await open(t, { token: 'token-A2' });
  await flush();
  assert.deepEqual(api.calls.map(call => call.token), ['Bearer token-A', 'Bearer token-A2', 'Bearer token-A2']);
  assert.deepEqual(restored.getSnapshot().entries, []);
});

test('断网中止上传，联网自动重试，退出登录后旧请求的迟到响应不能继续确认', async t => {
  const api = server(t);
  const late = Promise.withResolvers();
  api.upload = (uri, { signal }) => api.uploads.length === 1
    ? new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))
    : late.promise;
  const queue = await open(t);
  await queue.enqueue(draft(1));
  await flush();
  queue.setOnline(false);
  await flush();
  assert.ok(api.uploads[0].options.signal.aborted);
  queue.setOnline(true);
  await flush();
  assert.equal(api.uploads.length, 2);
  queue.stop();
  assert.ok(api.uploads[1].options.signal.aborted);
  late.resolve(receipt);
  await flush();
  assert.deepEqual(api.calls.map(c => c.path), ['batch', 'batch']);
  assert.equal((await recordingStore.load('10'))[0].stage, 'upload');
});

test('即将过期的 STS 凭证需重取，文件缺失则停止自动重试', async t => {
  const api = server(t);
  api.reply = (call, response) => {
    if (api.calls.length === 1) response.items[0].authorization.Expiration = new Date(Date.now() + 1000).toISOString();
    return response;
  };
  const queue = await open(t);
  const item = draft(1);
  await queue.enqueue(item);
  await flush();
  assert.equal(api.uploads.length, 0);
  queue.wake();
  await flush();
  assert.equal(api.uploads.length, 1);
  assert.deepEqual(api.calls[0].body.items, api.calls[1].body.items);
  const missing = draft(2);
  queue.setOnline(false);
  await queue.enqueue(missing);
  files.delete(missing.uri); // 本地保存成功后、重新联网前丢失
  queue.setOnline(true);
  await flush();
  assert.match(queue.getSnapshot().entries[0].failure, /文件不存在/);
  assert.equal(api.calls.length, 3);
});

test('没有所属账号的记录不展示、不上传，也不能被当前账号覆盖', async t => {
  const api = server(t);
  // 模拟设备上已存在、允许 owner 为空的表。
  await db.execAsync('CREATE TEMP TABLE recordings (id TEXT PRIMARY KEY, owner TEXT, data TEXT NOT NULL)');
  t.after(() => db.execAsync('DROP TABLE temp.recordings'));
  const item = draft(1);
  await db.runAsync('INSERT INTO recordings VALUES (?, NULL, ?)', item.id,
    JSON.stringify({ ...item, uri: 'Audio/1.m4a' }));
  const queue = await open(t);
  await flush();
  assert.deepEqual(queue.getSnapshot().entries, []);
  assert.deepEqual(api.calls, []);
  await assert.rejects(queue.enqueue(item), /不属于当前账号/);
  assert.ok(files.has(item.uri));
});

test('跨账号写入整批回滚且无法误删', async () => {
  const first = { ...draft(1), ownerId: '10' };
  const second = { ...draft(2), ownerId: '20' };
  await recordingStore.save([first, second]);
  const wrongOwner = { ...second, ownerId: '10' };
  await assert.rejects(recordingStore.save([{ ...first, sessionId: 77 }, wrongOwner]), /不属于当前账号/);
  assert.equal((await recordingStore.load('10'))[0].sessionId, null);
  await recordingStore.remove(wrongOwner);
  assert.ok(files.has(second.uri));
});

test('启动只清理过期的残留录音，保留刚录完未入队的草稿、其他账号的待传文件和目录外的文件', async t => {
  const mine = { ...draft(1), ownerId: '10' };
  const theirs = { ...draft(2), ownerId: '20' };
  await recordingStore.save([mine, theirs]);
  draft(3); // 录音中进程被终止，文件没有入队
  files.set(`${root}ExpoAudio/recording-interrupted.m4a`, 'audio');
  t.mock.timers.tick(2 * 24 * 60 * 60 * 1000);
  const unsaved = draft(5).uri;
  const unrelated = `${root}other.m4a`;
  files.set(unrelated, 'audio');
  const { recordingStore: restarted } = await import('../src/services/pending-recordings.ts?restart');
  await restarted.load('10');
  assert.deepEqual([...files.keys()], [mine.uri, theirs.uri, unsaved, unrelated]);
  // 同一进程内不再清理：此后录音页可能正在写入新文件。
  const recording = draft(4).uri;
  await restarted.load('10');
  assert.ok(files.has(recording));
});

test('详情与本地按素材、片段去重，迟到的详情不能覆盖新录音或恢复已删除片段', () => {
  const entry = { ...draft(1), assetId: 11, sessionId: 77 };
  const pending = mapPendingEntry(entry, { offline: true, needsLogin: false, uploadingIds: new Set() });
  const saved = mapSavedEntry({ ...entry, fragmentId: 111 });
  const remote = { ...saved, local_id: 'remote', source_asset: { asset_id: 11 }, uri: 'remote-url' };
  const other = mapSavedEntry({ ...draft(2), assetId: 22, sessionId: 77, fragmentId: 222 });
  assert.equal(pending.uploadStatus, 'waiting');
  assert.deepEqual(mergeServerAndPendingRecordings([remote], [pending]), [pending]);
  const merged = mergeServerAndPendingRecordings([remote], [saved, other]);
  assert.deepEqual(merged.map(item => item.local_id), [saved.local_id, other.local_id]);
  assert.equal(merged[0].uri, 'remote-url');
  assert.deepEqual(mergeServerAndPendingRecordings([remote], merged, new Set([111])), [other]);
});

test('录音页和录音列表页共用云端片段：在列表里删除后数量立即减少，迟到的详情不能恢复，都离开后重新以云端为准', t => {
  const detail = {
    session_id: 77, title: '我的家乡',
    fragments: [31, 32].map(id => ({
      fragment_id: id, session_id: 77, recorded_at: '2026-01-01T00:00:00Z',
      source_asset: { asset_id: id, upload_status: 'uploaded', duration_ms: 2000 },
    })),
  };
  const receiveDetail = () => updateSessionItems(77, (current, removed) =>
    mergeServerAndPendingRecordings(mapSessionToRecordings(detail), current, removed));
  const fragments = () => getSessionItems(77).map(item => item.fragment_id);
  let updates = 0;
  t.after(subscribeSessionItems(() => { updates++; }));

  const leaveRecorder = openSessionItems(77);
  receiveDetail();
  const leaveList = openSessionItems(77);
  assert.deepEqual(fragments(), [31, 32]);
  assert.equal(getSessionItems(77), getSessionItems(77));
  assert.deepEqual(getSessionItems(88), []);

  removeSessionItem(77, 32);
  assert.deepEqual(fragments(), [31]);
  assert.equal(updates, 2);
  receiveDetail();
  assert.deepEqual(fragments(), [31]);
  leaveList();
  assert.deepEqual(fragments(), [31]);

  leaveRecorder();
  receiveDetail();
  removeSessionItem(77, 31);
  assert.deepEqual(fragments(), []);
  t.after(openSessionItems(77));
  receiveDetail();
  assert.deepEqual(fragments(), [31, 32]);
});
