import { randomUUID } from 'expo-crypto';

import type { RecordingSnapshot } from '@/services/recording-queue';
import type { PendingRecordingEntry, SavedRecording } from '@/services/recording-task';
import type { RecordingItem, RecordingSession, RecordingSessionDetail } from '@/types/recording';
import type { TopicItem } from '@/types/topic';

export const REST_WAVE = [
  8, 12, 8, 16, 8, 14, 20, 10, 16, 24,
  12, 20, 10, 26, 16, 12, 22, 9, 14, 8,
];

export const CARD_WAVE = [
  8, 12, 20, 8, 16, 24, 12, 20, 8,
  16, 20, 12, 24, 16, 8, 16, 12,
];

export const MAX_RECORDING_DURATION_MS = 10 * 60 * 1000;
export const LIMIT_WARNING_SECONDS = 60;
export const RECORDING_SAMPLE_RATE_HZ = 44_100;
export const FREE_RECORDING_TITLE = '自由记录';

export function formatRecordingTitle(title: string | null | undefined, topicId?: number | null) {
  if (topicId == null && title === '说两句') return FREE_RECORDING_TITLE;
  return title || '语音记录';
}

export function homeRecordingParams(topic?: TopicItem) {
  // 每次点「说两句」都分配新会话；同一页面内录制的多段仍共用这个编号。
  if (!topic) return { topic: FREE_RECORDING_TITLE, localSessionId: randomUUID() };
  return {
    topic: topic.title,
    topicId: String(topic.topic_id),
    ...(topic.session_id != null ? { recordingId: String(topic.session_id) } : {}),
  };
}

export function recordingSaveErrorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (/ENOSPC|SQLITE_FULL|QuotaExceededError|database or disk is full|no space left on device/i.test(`${code} ${error}`)) {
    return '本机存储空间不足，请腾出空间后重新保存。';
  }
  return '未能保存到本机，请留在此页并重新保存。';
}

export const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const formatDuration = (milliseconds: number) => {
  return formatTime(Math.floor(milliseconds / 1000));
};

export const formatDay = (date: Date) => {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('zh-CN', sameYear ? { month: 'long', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' });
};

export const formatNoteDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : formatDay(date);
};

export const formatRecordedAt = (value: string | null) => {
  if (!value) return '录音时间未知';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `今天 ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `昨天 ${time}`;
  return `${formatDay(date)} ${time}`;
};

const recordedAtMillis = (item: RecordingItem) => {
  const millis = Date.parse(item.recordedAt);
  return Number.isNaN(millis) ? 0 : millis;
};

export function mapSessionToRecordings(session: RecordingSessionDetail): RecordingItem[] {
  const fragments = Array.isArray(session.fragments) ? session.fragments : [];
  return fragments.map(fragment => mapFragmentToRecording(
    fragment,
    session.title || session.topic_title || '录音'
  ));
}

export function mapFragmentToRecording(fragment: RecordingSessionDetail['fragments'][number], fallbackTitle: string): RecordingItem {
  const asset = fragment.source_asset;
  const durationMillis = asset?.duration_ms ?? 0;
  const recordedAt = fragment.recorded_at ?? asset?.created_at ?? new Date().toISOString();
  return {
    local_id: `fragment-${fragment.fragment_id}`,
    fragment_id: fragment.fragment_id,
    session_id: fragment.session_id,
    sequence_no: fragment.sequence_no,
    contributor_id: fragment.contributor_id,
    source_type: fragment.source_type,
    is_private: fragment.is_private,
    source_asset: asset,
    content_text: fragment.content_text ?? null,
    transcript_raw: fragment.transcript_raw ?? null,
    transcript_edited: fragment.transcript_edited ?? null,
    recorded_at: recordedAt,
    attachments: fragment.attachments ?? [],
    title: asset?.filename || fallbackTitle,
    time: formatRecordedAt(recordedAt),
    recordedAt,
    duration: formatDuration(durationMillis),
    durationMillis,
    uri: asset?.download_url ?? '',
    waveform: CARD_WAVE,
  };
}

export function mapPendingEntry(
  entry: PendingRecordingEntry,
  state: Pick<RecordingSnapshot, 'offline' | 'needsLogin' | 'uploadingIds'>,
): RecordingItem {
  return {
    local_id: entry.id,
    fragment_id: null,
    session_id: entry.sessionId,
    sequence_no: null,
    contributor_id: null,
    source_type: 'audio',
    is_private: false,
    source_asset: null,
    content_text: null,
    transcript_raw: null,
    transcript_edited: null,
    recorded_at: entry.recordedAt,
    attachments: [],
    title: entry.title,
    time: formatRecordedAt(entry.recordedAt),
    recordedAt: entry.recordedAt,
    duration: formatDuration(entry.durationMillis),
    durationMillis: entry.durationMillis,
    uri: entry.uri,
    waveform: CARD_WAVE,
    pendingAssetId: entry.assetId,
    uploadStatus: entry.failure ? 'failed' : state.needsLogin ? 'paused'
      : state.offline || !state.uploadingIds.has(entry.id) ? 'waiting' : 'uploading',
    uploadError: entry.failure,
  };
}

/** 服务端的上传状态只用于展示，不把云端片段当作本机任务去播放或重试。 */
export function fragmentSyncStatus(item: RecordingItem): RecordingItem['uploadStatus'] {
  if (item.uploadStatus) return item.uploadStatus;
  switch (item.source_asset?.upload_status) {
    case 'pending':
    case 'uploading':
      return 'uploading';
    case 'failed':
      return 'failed';
    default:
      return undefined;
  }
}

/** 确认响应只有片段编号。先直接展示已保存的条目，播放时再获取下载链接。 */
export function mapSavedEntry(entry: SavedRecording): RecordingItem {
  return {
    ...mapPendingEntry(entry, { offline: false, needsLogin: false, uploadingIds: new Set() }),
    fragment_id: entry.fragmentId,
    uploadStatus: undefined,
    pendingAssetId: undefined,
    uri: '',
  };
}

export function mergeServerAndPendingRecordings(
  serverItems: RecordingItem[],
  currentItems: RecordingItem[],
  removedFragmentIds?: ReadonlySet<number>,
) {
  // 多段同时同步时，较早的详情请求可能更晚返回，而且当时服务端还没有后几段。
  // 用片段编号合并，避免这份旧结果把已经显示出来的录音整表换掉。
  const pendingById = new Map<string, RecordingItem>();
  for (const item of currentItems) {
    if (item.uploadStatus) pendingById.set(item.local_id, item);
  }
  const serverById = new Map<number, RecordingItem>();
  for (const item of currentItems) {
    if (!item.uploadStatus && item.fragment_id != null && !removedFragmentIds?.has(item.fragment_id)) {
      serverById.set(item.fragment_id, item);
    }
  }
  for (const item of serverItems) {
    if (item.fragment_id != null && !removedFragmentIds?.has(item.fragment_id)) {
      const previous = serverById.get(item.fragment_id);
      serverById.set(item.fragment_id, previous ? { ...item, local_id: previous.local_id } : item);
    }
  }
  // 详情可能先于确认响应返回。保留本地播放地址和重试入口，直到队列收到 saved。
  const pendingItems = [...pendingById.values()].filter(
    item => item.fragment_id == null || !serverById.has(item.fragment_id),
  );
  const pendingAssets = new Set(pendingItems.map(item => item.pendingAssetId));
  const remote = [...serverById.values()].filter(
    item => !item.source_asset || !pendingAssets.has(item.source_asset.asset_id),
  );
  return [...pendingItems, ...remote];
}

export interface RecordingHistoryRow {
  key: string;
  sessionId: number | null;
  localSessionId?: string;
  topicId: number | null;
  title: string;
  recordedAt: string | null;
  count: number;
  duration: number;
  attachmentCount?: number;
  excerpt?: string;
}

/** 列表接口只有汇总数。确认请求可能已生效但回执尚未到达时，额外核对该项目的素材编号。 */
export type HistorySession = RecordingSession & { assetIds?: ReadonlySet<number> };

export function recordingHistory(
  sessions: HistorySession[],
  entries: PendingRecordingEntry[],
  sessionIds: ReadonlyMap<string, number> = new Map(),
) {
  // 刚建立云端会话时沿用草稿的 React key，最后一段出队时也不重建卡片。
  const keys = new Map<number, string>();
  for (const [localId, id] of sessionIds) {
    if (!keys.has(id)) keys.set(id, localId);
  }
  const rows = new Map<number | string, RecordingHistoryRow>();
  const cloudAssets = new Map<number, ReadonlySet<number>>();
  for (const session of sessions) {
    const id = session.session_id;
    if (session.assetIds) cloudAssets.set(id, session.assetIds);
    const excerpt = session.transcript_excerpt?.trim();
    rows.set(id, {
      key: keys.get(id) ?? `session:${id}`,
      sessionId: id,
      topicId: session.topic_id,
      title: formatRecordingTitle(session.topic_title || session.title, session.topic_id),
      recordedAt: session.last_recorded_at ?? session.created_at,
      count: session.fragment_count,
      duration: session.duration_ms,
      ...(session.attachment_count > 0 ? { attachmentCount: session.attachment_count } : {}),
      ...(excerpt ? { excerpt } : {}),
    });
  }

  // 不按话题或标题合并：两次「说两句」必须仍是不同的项目。
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const id = entry.sessionId ?? sessionIds.get(entry.localSessionId) ?? null;
    if (id != null && entry.assetId != null && cloudAssets.get(id)?.has(entry.assetId)) continue;
    const group = id ?? entry.localSessionId;
    const row: RecordingHistoryRow = rows.get(group) ?? {
      key: id == null ? entry.localSessionId : keys.get(id) ?? `session:${id}`,
      sessionId: id,
      localSessionId: id == null ? entry.localSessionId : undefined,
      topicId: entry.topicId ?? null,
      title: formatRecordingTitle(entry.title, entry.topicId),
      recordedAt: null,
      count: 0,
      duration: 0,
    };
    if (!row.count || !row.recordedAt || Date.parse(entry.recordedAt) > Date.parse(row.recordedAt)) {
      row.recordedAt = entry.recordedAt;
    }
    row.count++;
    row.duration += entry.durationMillis;
    rows.set(group, row);
  }
  const timestamp = (row: RecordingHistoryRow) => Date.parse(row.recordedAt ?? '') || 0;
  return [...rows.values()].sort((a, b) => timestamp(b) - timestamp(a));
}

export function recordingHistoryParams(row: Pick<RecordingHistoryRow, 'title' | 'topicId' | 'sessionId' | 'localSessionId'>) {
  return {
    topic: row.title,
    ...(row.topicId != null && { topicId: String(row.topicId) }),
    ...(row.sessionId != null ? { recordingId: String(row.sessionId) } : { localSessionId: row.localSessionId }),
  };
}

export type RecordingRouteParams = {
  topic?: string;
  topicId?: string | string[];
  recordingId?: string | string[];
  localSessionId?: string;
};

function routeId(value: string | string[] | undefined) {
  const first = Array.isArray(value) ? value[0] : value;
  return first && /^\d+$/.test(first) ? Number(first) : null;
}

export function parseRecordingParams(params: RecordingRouteParams) {
  const topicId = routeId(params.topicId);
  const recordingId = routeId(params.recordingId);
  const localId = typeof params.localSessionId === 'string' ? params.localSessionId : undefined;
  const topic = formatRecordingTitle(typeof params.topic === 'string' ? params.topic : null, topicId);
  return { topic, topicId, recordingId, localId };
}

/** 有服务端编号后只按该编号归属片段；新录音拿到编号前按本地会话隔离。 */
export function belongsToSession(entry: PendingRecordingEntry, sessionId: number | null, localSessionId: string) {
  return sessionId != null ? entry.sessionId === sessionId : entry.localSessionId === localSessionId;
}

export function sessionRecordings(
  serverItems: RecordingItem[],
  snapshot: Pick<RecordingSnapshot, 'entries' | 'offline' | 'needsLogin' | 'uploadingIds'>,
  sessionId: number | null,
  localSessionId: string,
) {
  const pending = snapshot.entries
    .filter(entry => belongsToSession(entry, sessionId, localSessionId))
    .map(entry => mapPendingEntry(entry, snapshot));
  return mergeServerAndPendingRecordings(serverItems, pending)
    .sort((a, b) => recordedAtMillis(b) - recordedAtMillis(a));
}
