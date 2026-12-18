import type { PendingRecordingEntry } from '@/services/pending-recordings';
import type { RecordingItem, RecordingSessionDetail } from '@/types/recording';

export const REST_WAVE = [
  8, 12, 8, 16, 8, 14, 20, 10, 16, 24,
  12, 20, 10, 26, 16, 12, 22, 9, 14, 8,
];

export const CARD_WAVE = [
  8, 12, 20, 8, 16, 24, 12, 20, 8,
  16, 20, 12, 24, 16, 8, 16, 12,
];

export const MAX_RECORDING_DURATION_MS = 10 * 60 * 1000;
export const RECORDING_SAMPLE_RATE_HZ = 44_100;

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

export const recordedAtMillis = (item: RecordingItem) => {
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

export function mapPendingEntry(entry: PendingRecordingEntry): RecordingItem {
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
    uploadStatus: 'uploading',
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
      serverById.set(item.fragment_id, item);
    }
  }
  const pendingItems = [...pendingById.values()].filter(
    item => item.fragment_id == null || !serverById.has(item.fragment_id),
  );
  return [...pendingItems, ...serverById.values()];
}
