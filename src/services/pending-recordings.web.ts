import type { PendingRecordingEntry, RecordingStore } from '@/services/recording-task';

type Row = PendingRecordingEntry & { blob?: Blob };

// 等到事务提交后才向界面报告保存成功。
function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => () => T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mars-recordings', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('pending', { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction('pending', mode);
      database.close();
      tx.onabort = () => reject(tx.error ?? new Error('本地录音保存失败。'));
      const result = run(tx.objectStore('pending'));
      tx.oncomplete = () => resolve(result());
    };
  });
}

export const recordingStore: RecordingStore = {
  async load(ownerId) {
    const rows = await transaction<Row[]>('readonly', store => {
      const request = store.getAll();
      return () => request.result;
    });
    return rows.filter(row => row.ownerId === ownerId)
      .map(({ blob: _blob, ...entry }) => ({ ...entry, uri: `pending-recording://${entry.id}` }));
  },

  async save(entries, sourceUri) {
    let source: Blob | undefined;
    if (sourceUri) {
      const response = await fetch(sourceUri);
      if (!response.ok) throw new Error('无法读取录音。');
      source = await response.blob();
    }
    await transaction('readwrite', store => {
      for (const entry of entries) {
        const request = store.get(entry.id);
        request.onsuccess = () => {
          const row: Row | undefined = request.result;
          if (row ? row.ownerId !== entry.ownerId : !source) {
            store.transaction.abort();
            return;
          }
          store.put({ ...entry, blob: row?.blob ?? source });
        };
      }
      return () => undefined;
    });
  },

  remove(entry) {
    return transaction('readwrite', store => {
      const request = store.get(entry.id);
      request.onsuccess = () => {
        if (request.result?.ownerId === entry.ownerId) store.delete(entry.id);
      };
      return () => undefined;
    });
  },
};

export function getPendingRecordingBlob(ownerId: string, id: string): Promise<Blob | null> {
  return transaction('readonly', store => {
    const request = store.get(id);
    return () => request.result?.ownerId === ownerId ? request.result.blob ?? null : null;
  });
}
