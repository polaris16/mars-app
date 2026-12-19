import { Platform } from 'react-native';

import { recordingStore } from '@/services/pending-recordings';
import type { PendingRecordingEntry, RecordingDraft, SavedRecording } from '@/services/recording-task';
import { processPendingRecordingUpload, recordingSyncError } from '@/services/recordingService';

const CONCURRENCY = 2;
const ATTEMPT_TIMEOUT = 3 * 60_000;
const MAX_RETRY_DELAY = 30_000;

export interface RecordingSnapshot {
  ready: boolean;
  loadError: boolean;
  offline: boolean;
  needsLogin: boolean;
  entries: PendingRecordingEntry[];
  uploadingIds: ReadonlySet<string>;
  sessionIds: ReadonlyMap<string, number>;
}

// 只串行化本地事务（包括切换账号前尚未完成的写入），不在锁内等待网络。
let writes = Promise.resolve();
function serialize(operation: () => Promise<void>) {
  const result = writes.then(operation);
  writes = result.catch(() => {});
  return result;
}

/** 每次登录一个队列。网络请求绑定创建队列时的账号，不读取之后登录的用户凭证。 */
export class RecordingQueue {
  readonly ownerId: string;
  private readonly token: string;
  private readonly listeners = new Set<() => void>();
  private readonly savedListeners = new Set<(entry: SavedRecording) => void>();
  private readonly running = new Map<string, AbortController>();
  private enabled = false;
  private timer?: ReturnType<typeof setTimeout>;
  private state: RecordingSnapshot = {
    ready: false, loadError: false, offline: false, needsLogin: false,
    entries: [], uploadingIds: new Set(), sessionIds: new Map(),
  };

  constructor(ownerId: string, token: string) {
    this.ownerId = ownerId;
    this.token = token;
  }

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  onSaved(listener: (entry: SavedRecording) => void) {
    this.savedListeners.add(listener);
    return () => { this.savedListeners.delete(listener); };
  }

  private publish(changes: Partial<RecordingSnapshot>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach(listener => listener());
  }

  start() {
    this.enabled = true;
    return serialize(async () => {
      if (!this.enabled) return;
      if (this.state.ready) return this.schedule();
      const entries = await recordingStore.load(this.ownerId);
      const sessionIds = new Map<string, number>();
      for (const entry of entries) {
        if (entry.sessionId) sessionIds.set(entry.localSessionId, entry.sessionId);
      }
      entries.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
      this.publish({ entries, sessionIds, ready: true, loadError: false });
      this.schedule();
    }).catch(() => this.publish({ loadError: true }));
  }

  stop() {
    this.enabled = false;
    clearTimeout(this.timer);
    this.running.forEach(controller => controller.abort());
    this.running.clear();
  }

  setOnline(online: boolean) {
    const offline = !online;
    if (this.state.offline === offline) return;
    this.publish({ offline });
    if (online) return this.wake();
    clearTimeout(this.timer);
    this.running.forEach(controller => controller.abort());
  }

  wake() {
    if (!this.enabled) return;
    if (this.state.loadError) {
      void this.start();
      return;
    }
    void serialize(async () => {
      if (!this.enabled || this.state.offline || this.state.needsLogin) return;
      if (this.state.entries.some(entry => entry.nextAttemptAt)) {
        this.publish({
          entries: this.state.entries.map(item => item.nextAttemptAt ? { ...item, nextAttemptAt: undefined } : item),
        });
      }
      this.schedule();
    });
  }

  enqueue(draft: RecordingDraft) {
    return serialize(async () => {
      if (!this.state.ready) throw new Error('无法读取本地录音队列。');
      // 文件可能已从缓存移走。先更新页面保留的草稿，数据库写入失败时重试和放弃都用新地址。
      if (recordingStore.prepareFile) draft.uri = await recordingStore.prepareFile(draft.uri);
      const entry: PendingRecordingEntry = {
        ...draft,
        uri: Platform.OS === 'web' ? `pending-recording://${draft.id}` : draft.uri,
        ownerId: this.ownerId,
        clientFileId: draft.id,
        stage: 'authorize',
      };
      await this.persist(entry, draft.uri);
    });
  }

  retry(id: string) {
    return serialize(async () => {
      const entry = this.state.entries.find(item => item.id === id);
      if (!entry || this.running.has(id) || this.state.needsLogin) return;
      await this.persist({ ...entry, failure: undefined, retryCount: 0, nextAttemptAt: undefined });
    });
  }

  /** 调用者已持有写锁。首段拿到会话 ID 后，原子地绑定同组中等待的所有录音。 */
  private async persist(next: PendingRecordingEntry, sourceUri?: string) {
    const { entries, sessionIds } = this.state;
    const sessionId = next.sessionId ?? sessionIds.get(next.localSessionId) ?? null;
    const entry = { ...next, sessionId };
    const changes = [entry];
    const updated = entries.map(item => {
      if (item.id === entry.id) return entry;
      if (sessionId && !item.sessionId && item.localSessionId === entry.localSessionId) {
        const bound = { ...item, sessionId };
        changes.push(bound);
        return bound;
      }
      return item;
    });
    if (!updated.includes(entry)) updated.push(entry);
    await recordingStore.save(changes, sourceUri);
    this.publish({
      entries: updated,
      sessionIds: sessionId && sessionIds.get(entry.localSessionId) !== sessionId
        ? new Map(sessionIds).set(entry.localSessionId, sessionId)
        : sessionIds,
    });
    this.schedule();
  }

  private schedule() {
    clearTimeout(this.timer);
    if (!this.enabled || !this.state.ready || this.state.needsLogin || this.state.offline) return;
    const unbound = new Set<string>();
    let delay = Infinity;
    for (const entry of this.state.entries) {
      if (this.running.size >= CONCURRENCY) break;
      if (entry.failure) continue;
      if (!entry.sessionId) {
        // 首段授权的响应丢失时，仍由同一个 UUID 重试，不能由下一段另建会话。
        if (unbound.has(entry.localSessionId)) continue;
        unbound.add(entry.localSessionId);
      }
      if (this.running.has(entry.id)) continue;
      const wait = (entry.nextAttemptAt ?? 0) - Date.now();
      if (wait > 0) {
        delay = Math.min(delay, wait, MAX_RETRY_DELAY);
        continue;
      }
      const controller = new AbortController();
      this.running.set(entry.id, controller);
      void this.attempt(entry, controller);
    }
    // 同组后续片段可能在等首段创建会话，也可能在等并发名额；只有实际执行的任务才是「同步中」。
    const { uploadingIds } = this.state;
    if (uploadingIds.size !== this.running.size || [...uploadingIds].some(id => !this.running.has(id))) {
      this.publish({ uploadingIds: new Set(this.running.keys()) });
    }
    if (Number.isFinite(delay)) this.timer = setTimeout(() => this.schedule(), delay);
  }

  private async attempt(entry: PendingRecordingEntry, controller: AbortController) {
    const active = () => this.running.get(entry.id) === controller;
    const timeout = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT);
    try {
      const saved = await processPendingRecordingUpload(
        { ...entry, nextAttemptAt: undefined },
        this.token,
        controller.signal,
        next => serialize(async () => {
          if (!active()) throw new Error('同步已暂停。');
          await this.persist(next);
        }),
      );
      await serialize(async () => {
        if (!active()) return;
        await recordingStore.remove(saved);
        this.savedListeners.forEach(listener => listener(saved));
        this.publish({ entries: this.state.entries.filter(item => item.id !== entry.id) });
      });
    } catch (error) {
      if (!active() || (this.state.offline && controller.signal.aborted)) return;
      const failure = recordingSyncError(error);
      if (failure.action === 'login') {
        this.publish({ needsLogin: true });
        this.running.forEach(job => job.abort());
        this.running.clear();
        return;
      }
      await serialize(async () => {
        if (!active()) return;
        const current = this.state.entries.find(item => item.id === entry.id);
        if (!current) return;
        const count = current.retryCount ?? 0;
        await this.persist(failure.action === 'stop'
          ? { ...current, failure: failure.message, nextAttemptAt: undefined }
          : { ...current, retryCount: count + 1, nextAttemptAt: Date.now() + Math.min(2000 * 2 ** count, MAX_RETRY_DELAY) });
      }).catch(() => {
        // 存储满时也不能让失败任务立即反复运行；磁盘上仍保留上一次成功提交的状态。
        this.publish({ entries: this.state.entries.map(item => item.id === entry.id
          ? { ...item, failure: '无法更新本地记录，请检查存储空间。' } : item) });
      });
    } finally {
      clearTimeout(timeout);
      if (active()) {
        this.running.delete(entry.id);
        this.schedule();
      }
    }
  }
}
