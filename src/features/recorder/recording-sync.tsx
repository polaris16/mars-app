import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { RecordingQueue } from '@/services/recording-queue';
import { useAuth } from '@/store/AuthContext';

const RecordingSync = createContext<RecordingQueue | null>(null);

export function RecordingSyncProvider({ children }: { children: ReactNode }) {
  const { initialized, user, token } = useAuth();
  const ownerId = initialized && user?.id !== 'unknown-user' ? user?.id : undefined;
  const queue = useMemo(() => ownerId && token ? new RecordingQueue(ownerId, token) : null, [ownerId, token]);

  useEffect(() => {
    if (!queue) return;
    // 系统挂起期间可能收不到网络事件。回到前台时重新读取，迟到的查询不能覆盖较新的事件。
    let revision = 0;
    const update = (state: NetworkState) => {
      revision++;
      queue.setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    };
    const refreshNetwork = async () => {
      const request = ++revision;
      const state = await getNetworkStateAsync().catch(() => ({}));
      if (revision === request) update(state);
    };
    const network = addNetworkStateListener(update);
    void refreshNetwork();
    void queue.start();
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void refreshNetwork();
      queue.wake();
    });
    return () => {
      revision++;
      network.remove();
      listener.remove();
      queue.stop();
    };
  }, [queue]);

  return <RecordingSync.Provider value={queue}>{children}</RecordingSync.Provider>;
}

export function useRecordingQueue() {
  return useContext(RecordingSync);
}

export function useRecordingSnapshot(queue: RecordingQueue) {
  return useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
}
