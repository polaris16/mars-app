import { recordingHistory, type HistorySession, type RecordingHistoryRow } from '@/features/recorder/recording-model';
import type { RecordingSnapshot } from '@/services/recording-queue';
import type { PendingRecordingEntry, SavedRecording } from '@/services/recording-task';
import { getRecordingSessionDetail } from '@/services/recordingService';
import type { RecordingSessionsResponse } from '@/types/recording';

/** 只补查本地片段关联的未分页项目或有可能已确认的素材，不对整页逐条请求详情。 */
export async function resolveHistorySessions(
  response: RecordingSessionsResponse,
  entries: PendingRecordingEntry[],
  loadDetail = getRecordingSessionDetail,
): Promise<HistorySession[]> {
  const sessions = new Map<number, HistorySession>(response.items.map(item => [item.session_id, item]));
  const hasOtherPages = response.page === 1 && response.total > response.items.length;
  const checking = new Set<number>();
  for (const entry of entries) {
    if (entry.sessionId == null) continue;
    const session = sessions.get(entry.sessionId);
    if ((!session && hasOtherPages) || (session?.fragment_count && entry.stage === 'complete' && entry.assetId != null)) {
      checking.add(entry.sessionId);
    }
  }
  const ids = [...checking];
  for (let i = 0; i < ids.length; i += 3) {
    await Promise.all(ids.slice(i, i + 3).map(async id => {
      try {
        const { fragments, ...session } = await loadDetail(id);
        if (session.session_id !== id || !Array.isArray(fragments)) return;
        const assetIds = new Set<number>();
        for (const fragment of fragments) {
          if (fragment.source_asset) assetIds.add(fragment.source_asset.asset_id);
        }
        sessions.set(id, { ...session, assetIds });
      } catch {
        // 单个项目核对失败不影响本机录音和其余项目的展示。
      }
    }));
  }
  return [...sessions.values()];
}

export interface HistoryPage {
  sessions: HistorySession[];
  total: number;
  page: number;
}

/** null 表示首屏还未就绪；空列表表示两端已读取完毕但确实没有项目。 */
export function historyView(snapshot: RecordingSnapshot, cloud: HistoryPage | null, saved: SavedRecording[], failed: boolean) {
  const localReady = snapshot.ready || snapshot.loadError;
  const online = !snapshot.offline && !snapshot.needsLogin;
  if (!localReady || (online && !cloud && !failed)) return null;
  const sessions = online && cloud ? cloud.sessions : [];
  const entries = online && saved.length ? [...snapshot.entries, ...saved] : snapshot.entries;
  const rows = recordingHistory(sessions, entries, snapshot.sessionIds);
  const hasMore = online && cloud != null && sessions.length < cloud.total;
  // 尚未加载的云端分页可能已有绑定了 session_id 的项目，只有纯本地项目一定是额外的。
  const localOnly = rows.filter(row => row.sessionId == null).length;
  const total = hasMore ? Math.max(rows.length, cloud.total + localOnly) : rows.length;
  return { rows, total, hasMore };
}

function recentDay(date: Date, now: Date) {
  if (date.toDateString() === now.toDateString()) return '今天';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return '昨天';
}

function sectionLabel(value: string | null, now: Date) {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '其他';
  const day = recentDay(date, now);
  if (day) return day;
  const month = `${date.getMonth() + 1} 月`;
  return date.getFullYear() === now.getFullYear() ? month : `${date.getFullYear()} 年 ${month}`;
}

export function groupHistoryRows(rows: readonly RecordingHistoryRow[], now = new Date()) {
  const sections: { label: string; items: RecordingHistoryRow[] }[] = [];
  for (const row of rows) {
    const label = sectionLabel(row.recordedAt, now);
    const current = sections.at(-1);
    if (current?.label === label) current.items.push(row);
    else sections.push({ label, items: [row] });
  }
  return sections;
}

export function formatHistoryTime(value: string | null, now = new Date()) {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (recentDay(date, now)) return time;
  const day = date.toLocaleDateString(
    'zh-CN',
    date.getFullYear() === now.getFullYear()
      ? { month: 'numeric', day: 'numeric' }
      : { year: 'numeric', month: 'numeric', day: 'numeric' },
  );
  return `${day} ${time}`;
}
