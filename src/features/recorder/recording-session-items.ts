import type { RecordingItem } from '@/types/recording';

type SessionItems = { items: RecordingItem[]; removed: Set<number>; pages: number };

/**
 * 会话中已加载的云端片段。录音列表页打开时录音页仍在它下面，两页读写同一份：
 * 列表和角标数量始终一致，在列表里删除后不用等录音页刷新。
 */
const sessions = new Map<number, SessionItems>();
const listeners = new Set<() => void>();
const NO_ITEMS: RecordingItem[] = [];

export function subscribeSessionItems(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getSessionItems(sessionId: number | null) {
  return sessionId == null ? NO_ITEMS : sessions.get(sessionId)?.items ?? NO_ITEMS;
}

/** 只在有页面打开时保留。最后一个页面离开后清掉，下次打开重新以云端为准。 */
export function openSessionItems(sessionId: number) {
  const session = sessions.get(sessionId) ?? { items: NO_ITEMS, removed: new Set(), pages: 0 };
  sessions.set(sessionId, session);
  session.pages++;
  return () => {
    session.pages--;
    if (session.pages === 0) sessions.delete(sessionId);
  };
}

export function updateSessionItems(
  sessionId: number,
  update: (items: RecordingItem[], removed: ReadonlySet<number>) => RecordingItem[],
) {
  const session = sessions.get(sessionId);
  // 请求可能在页面离开后才返回，此时没有需要更新的页面。
  if (!session) return;
  session.items = update(session.items, session.removed);
  listeners.forEach(listener => listener());
}

export function removeSessionItem(sessionId: number, fragmentId: number) {
  sessions.get(sessionId)?.removed.add(fragmentId);
  updateSessionItems(sessionId, items => items.filter(item => item.fragment_id !== fragmentId));
}
