import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export interface PendingRecordingEntry {
  id: string;
  sessionId: number | null;
  topicId?: number | null;
  title: string;
  recordedAt: string;
  durationMillis: number;
  sampleRateHz: number;
  uri: string;
  clientFileId?: string;
  stage?: 'authorize' | 'upload' | 'complete' | 'fragment';
  assetId?: number;
  uploadRetryCount?: number;
  authorizationExpiresAt?: string;
  nextAttemptAt?: number;
  uploadReceipt?: {
    uploadUrl: string;
    etag: string;
    versionId: string;
  };
}

const STORAGE_KEY = 'mars-pending-recordings-v1';
const DB_NAME = 'mars-recordings';
const STORE_NAME = 'pending';
let updateQueue = Promise.resolve();

function withSerializedUpdate<T>(operation: () => Promise<T>): Promise<T> {
  const result = updateQueue.then(operation, operation);
  updateQueue = result.then(() => undefined, () => undefined);
  return result;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地录音存储。'));
  });
}

async function webTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('本地录音存储失败。'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('本地录音存储失败。'));
    };
  });
}

function nativeManifestFile() {
  return new File(Paths.document, STORAGE_KEY + '.json');
}

async function readNativeEntries(): Promise<PendingRecordingEntry[]> {
  const file = nativeManifestFile();
  if (!file.exists) return [];
  try {
    const entries: unknown = JSON.parse(await file.text());
    return Array.isArray(entries) ? entries as PendingRecordingEntry[] : [];
  } catch {
    throw new Error('本地录音记录无法读取。');
  }
}

async function writeNativeEntries(entries: PendingRecordingEntry[]) {
  const file = nativeManifestFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(entries));
}

export async function savePendingRecording(entry: PendingRecordingEntry, sourceUri: string) {
  await withSerializedUpdate(async () => {
    if (Platform.OS === 'web') {
      const response = await fetch(sourceUri);
      if (!response.ok) throw new Error('无法保存本地录音文件。');
      const blob = await response.blob();
      await webTransaction('readwrite', store => store.put({ ...entry, blob }));
      return;
    }

    const source = new File(sourceUri);
    const copy = new File(Paths.document, `pending-recording-${entry.id}.m4a`);
    if (copy.exists) copy.delete();
    await source.copy(copy);
    const stored = { ...entry, uri: copy.uri };
    const entries = await readNativeEntries();
    await writeNativeEntries([stored, ...entries.filter(current => current.id !== stored.id)]);
  });
}

export async function updatePendingRecording(entry: PendingRecordingEntry) {
  await withSerializedUpdate(async () => {
    if (Platform.OS === 'web') {
      const current = await webTransaction<(PendingRecordingEntry & { blob: Blob }) | undefined>(
        'readonly',
        store => store.get(entry.id)
      );
      if (current) await webTransaction('readwrite', store => store.put({ ...current, ...entry }));
      return;
    }

    const entries = await readNativeEntries();
    await writeNativeEntries(entries.map(current => current.id === entry.id ? { ...current, ...entry } : current));
  });
}

export async function loadPendingRecordings(sessionId?: number | null): Promise<PendingRecordingEntry[]> {
  if (Platform.OS === 'web') {
    const entries = await webTransaction<(PendingRecordingEntry & { blob: Blob })[]>('readonly', store => store.getAll());
    return entries
      .filter(entry => sessionId == null || entry.sessionId === sessionId)
      .map(({ blob: _blob, ...entry }) => ({ ...entry, uri: `pending-recording://${entry.id}` }));
  }
  const entries = await readNativeEntries();
  return sessionId == null
    ? entries
    : entries.filter(entry => entry.sessionId === sessionId);
}

export async function getPendingRecordingBlob(id: string): Promise<Blob | null> {
  if (Platform.OS !== 'web') return null;
  const entry = await webTransaction<(PendingRecordingEntry & { blob: Blob }) | undefined>('readonly', store => store.get(id));
  return entry?.blob ?? null;
}

export async function getPendingRecordingPlaybackUri(id: string): Promise<string | null> {
  const blob = await getPendingRecordingBlob(id);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

export async function removePendingRecording(id: string, uri?: string) {
  await withSerializedUpdate(async () => {
    if (Platform.OS === 'web') {
      await webTransaction('readwrite', store => store.delete(id));
      return;
    }
    const entries = await readNativeEntries();
    const removed = entries.find(entry => entry.id === id);
    await writeNativeEntries(entries.filter(entry => entry.id !== id));
    for (const fileUri of new Set([removed?.uri, uri].filter((value): value is string => Boolean(value)))) {
      const audioFile = new File(fileUri);
      if (audioFile.exists) audioFile.delete();
    }
  });
}
