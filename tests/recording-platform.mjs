// Node 22.13+：只替换设备边界；队列、请求序列化、业务响应解析和 SQL 都用生产代码。
export { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export function resolve(name, context, next) {
  if (name.startsWith('@/')) {
    return { url: new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href, shortCircuit: true };
  }
  if (['react-native', 'expo-audio', 'expo-sqlite', 'expo-crypto', 'expo-file-system', 'expo-constants', 'expo-secure-store'].includes(name)) {
    return { url: import.meta.url, shortCircuit: true };
  }
  return next(name, context);
}

export default { expoConfig: { extra: { apiBaseUrl: 'https://test.invalid' } } };
export const Platform = { OS: 'ios' };
export const Paths = { document: { uri: 'file:///Documents/' }, cache: { uri: 'file:///Caches/' } };
export const UploadType = { BINARY_CONTENT: 0, MULTIPART: 1 };
export const CryptoDigestAlgorithm = { SHA1: 'SHA-1' };
export const digest = async () => new ArrayBuffer(20);

export const players = [];
export function createAudioPlayer(uri) {
  const player = {
    uri, playing: false, removed: false,
    addListener(event, listener) { this[event] = listener; },
    play() { this.playing = true; },
    pause() { this.playing = false; },
    remove() { this.playing = false; this.removed = true; },
  };
  players.push(player);
  return player;
}

export const files = new class extends Map {
  modified = new Map();
  set(uri, data) {
    this.modified.set(uri, Date.now());
    return super.set(uri, data);
  }
  clear() {
    this.modified.clear();
    super.clear();
  }
}();
export class File {
  static async downloadFileAsync(_url, file) {
    files.set(file.uri, 'audio');
    return file;
  }
  constructor(base, name) {
    this.uri = name ? base.uri + name : base;
  }
  get exists() { return files.has(this.uri); }
  get name() { return this.uri.split('/').pop(); }
  get size() { return files.get(this.uri)?.length ?? 0; }
  get modificationTime() { return files.modified.get(this.uri) ?? null; }
  delete() { files.delete(this.uri); }
  async move(destination) {
    if (!this.exists || destination.exists) throw new Error('无法移动文件。');
    files.set(destination.uri, files.get(this.uri));
    files.delete(this.uri);
    this.uri = destination.uri;
  }
  async digest() { return '0'.repeat(64); }
  async upload(url, options) { return File.upload(this.uri, options); }
}
export class Directory {
  constructor(base, name) {
    this.uri = `${base.uri}${name}/`;
  }
  create() {}
  get exists() { return this.list().length > 0; }
  list() { return [...files.keys()].filter(uri => uri.startsWith(this.uri)).map(uri => new File(uri)); }
}

const sql = new DatabaseSync(':memory:');
export const db = {
  async execAsync(query) { sql.exec(query); },
  async runAsync(query, ...args) { return sql.prepare(query).run(...args); },
  async getAllAsync(query, ...args) { return sql.prepare(query).all(...args); },
  async withExclusiveTransactionAsync(task) {
    sql.exec('BEGIN IMMEDIATE');
    try {
      await task(this);
      sql.exec('COMMIT');
    } catch (error) {
      sql.exec('ROLLBACK');
      throw error;
    }
  },
};
export const openDatabaseAsync = async () => db;
