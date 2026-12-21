import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/store/AuthContext';
import type { User, UserRole } from '@/types/user';

export const TOKEN_KEY = 'access_token';
export const SESSION_KEY = 'auth_session';
export type StorageKey = typeof TOKEN_KEY | typeof SESSION_KEY;

type StorageData = { token: string | null; session: string | null };
type SessionInfo = {
  user?: Partial<User>;
  roles?: UserRole[];
  currentRoleId?: string | null;
};

function parseSession(value: string | null) {
  if (!value) return { info: null, text: '暂无数据' };
  try {
    const info: SessionInfo | null = JSON.parse(value);
    return { info, text: JSON.stringify(info, null, 2) };
  } catch {
    return { info: null, text: value };
  }
}

export function useStorageDebug(onError: () => void) {
  const { logout } = useAuth();
  const [data, setData] = useState<StorageData>({ token: null, session: null });
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const session = useMemo(() => parseSession(data.session), [data.session]);

  useEffect(() => {
    let active = true;
    Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(SESSION_KEY),
    ]).then(([token, session]) => {
      if (active) setData({ token, session });
    }).catch(() => {
      if (active) onError();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [onError, revision]);

  function refresh() {
    setLoading(true);
    setRevision(current => current + 1);
  }

  async function remove(key: StorageKey) {
    try {
      await SecureStore.deleteItemAsync(key);
      refresh();
    } catch {
      onError();
    }
  }

  async function clearAll() {
    setLoading(true);
    try {
      await logout();
      setData({ token: null, session: null });
      return true;
    } catch {
      onError();
      return false;
    } finally {
      setLoading(false);
    }
  }

  return { data, session, loading, refresh, remove, clearAll };
}
