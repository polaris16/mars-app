import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { PendingRecordingEntry, RecordingStore } from '@/services/recording-task';

let database: Promise<SQLiteDatabase> | undefined;
const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;

async function openQueue() {
  const db = await openDatabaseAsync('recordings.db');
  await db.execAsync(`CREATE TABLE IF NOT EXISTS recordings (
    id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, data TEXT NOT NULL
  )`);
  await removeOrphanRecordings(db).catch(() => console.warn('未能清理残留的录音文件。'));
  return db;
}

/** 录音中进程被终止、放弃时删除失败等情况留下的文件，没有任何队列记录引用。 */
async function removeOrphanRecordings(db: SQLiteDatabase) {
  // 不按账号过滤，其他账号待上传的文件同样不能删。
  const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM recordings');
  const kept = new Set(rows.map(({ data }) => (JSON.parse(data) as PendingRecordingEntry).uri.split('/').pop()));
  // 开发刷新可能重开队列，此时刚停止的录音仍在页面草稿里，还没有数据库记录。
  const cutoff = Date.now() - ORPHAN_MIN_AGE_MS;
  // expo-audio 只往这两个目录写录音：iOS 为 ExpoAudio，Android 为 Audio。
  for (const name of ['ExpoAudio', 'Audio']) {
    const directory = new Directory(Paths.document, name);
    if (!directory.exists) continue;
    for (const item of directory.list()) {
      if (!(item instanceof File) || kept.has(item.name)) continue;
      const modified = item.modificationTime;
      if (modified != null && modified < cutoff) item.delete();
    }
  }
}

function getDatabase() {
  return database ??= openQueue().catch(error => {
    database = undefined;
    throw error;
  });
}

// iOS 升级应用后容器路径可能改变，数据库只保留 Documents 下的相对路径。
const documentRoot = () => Paths.document.uri.replace(/\/?$/, '/');

// Expo Go 项目标识可能被再次转义（%2F → %252F）。仅用于比较，不用解码后的路径读写。
function directoryKey(uri: string) {
  return decodeURIComponent(uri.replace(/%25(?=[\da-f]{2})/gi, '%'))
    .replace(/^file:\/\/\/private\/var\//, 'file:///var/')
    .replace(/\/?$/, '/');
}

// 允许录音器直接写到容器的 Documents 或 Caches 下，但不允许其他 Expo Go 项目的目录。
function isRecorderRoot(actual: string, expected: string) {
  return actual === expected || actual === expected.replace(/\/ExponentExperienceData\/.*$/, '/');
}

function checkRecording(file: File, location: string) {
  if (!file.exists) throw new Error(`找不到本地录音文件：${location}中不存在或不可读。`);
  if (file.size <= 0) throw new Error('本地录音文件为空。');
}

export const recordingStore: RecordingStore = {
  async load(ownerId) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ data: string }>(
      'SELECT data FROM recordings WHERE owner = ? ORDER BY rowid', ownerId,
    );
    const root = documentRoot();
    return rows.flatMap(({ data }) => {
      const entry: PendingRecordingEntry = JSON.parse(data);
      return entry.ownerId === ownerId ? [{ ...entry, uri: root + entry.uri }] : [];
    });
  },

  async prepareFile(uri) {
    const source = new File(uri);
    const root = documentRoot();
    if (source.uri.startsWith(root)) {
      checkRecording(source, '文档目录');
      return source.uri;
    }

    const match = /\/(ExpoAudio|Audio)\/([\w-]+\.m4a)$/.exec(source.uri);
    if (!match) throw new Error('无法识别本地录音路径。');
    const [, folder, name] = match;
    const relative = `${folder}/${name}`;
    const actual = directoryKey(source.uri.slice(0, -relative.length));
    const documents = directoryKey(root);
    const inDocuments = isRecorderRoot(actual, documents);
    const inCache = isRecorderRoot(actual, directoryKey(Paths.cache.uri));
    if (!inDocuments && !inCache) throw new Error('找不到本地录音文件：录音地址不属于当前应用。');

    const targetUri = root + relative;
    const destination = new File(targetUri);
    if (inDocuments && destination.exists && (actual === documents || !source.exists)) {
      checkRecording(destination, '项目文档目录');
      return targetUri;
    }

    // 优先用录音器返回的真实文件，而不是假设所有非项目文档路径都是缓存。
    const audio = inCache && !source.exists ? new File(new Directory(Paths.cache, folder), name) : source;
    checkRecording(audio, inCache ? '缓存目录' : '录音器文档目录');
    new Directory(Paths.document, folder).create({ idempotent: true });
    await audio.move(destination);
    return targetUri;
  },

  async save(entries) {
    const db = await getDatabase();
    const root = documentRoot();
    await db.withExclusiveTransactionAsync(async tx => {
      for (const entry of entries) {
        if (!entry.uri.startsWith(root)) throw new Error('录音不在本机文档目录中。');
        const data = JSON.stringify({ ...entry, uri: entry.uri.slice(root.length) });
        const result = await tx.runAsync(
          `INSERT INTO recordings (id, owner, data) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET data = excluded.data
           WHERE owner = excluded.owner`,
          entry.id, entry.ownerId, data,
        );
        if (!result.changes) throw new Error('录音不属于当前账号。');
      }
    });
  },

  async remove(entry) {
    const db = await getDatabase();
    await db.withExclusiveTransactionAsync(async tx => {
      const result = await tx.runAsync('DELETE FROM recordings WHERE id = ? AND owner = ?', entry.id, entry.ownerId);
      if (!result.changes) return;
      // 此时服务端已经确认。即使删除文件后进程中断，complete 也能无文件重放。
      const audio = new File(entry.uri);
      if (audio.exists) audio.delete();
    });
  },
};

export async function getPendingRecordingBlob(_ownerId: string, _id: string): Promise<Blob | null> {
  return null;
}
