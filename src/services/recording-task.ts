import type { OssUploadReceipt } from '@/services/oss-utils';

export interface RecordingDraft {
  id: string;
  localSessionId: string;
  sessionId: number | null;
  topicId?: number | null;
  title: string;
  recordedAt: string;
  durationMillis: number;
  sampleRateHz: number;
  uri: string;
}

export interface PendingRecordingEntry extends RecordingDraft {
  ownerId: string;
  clientFileId: string;
  stage: 'authorize' | 'upload' | 'complete';
  assetId?: number;
  uploadReceipt?: OssUploadReceipt;
  retryCount?: number;
  nextAttemptAt?: number;
  failure?: string;
}

export type SavedRecording = PendingRecordingEntry & { sessionId: number; assetId: number; fragmentId: number };

export interface RecordingStore {
  load: (ownerId: string) => Promise<PendingRecordingEntry[]>;
  /** 原生端在首次入队前将录音定位到持久目录。Web 在保存事务中写入 Blob。 */
  prepareFile?: (uri: string) => Promise<string>;
  /** 一次提交同组的所有变更。sourceUri 只在首次保存时提供。 */
  save: (entries: PendingRecordingEntry[], sourceUri?: string) => Promise<void>;
  remove: (entry: PendingRecordingEntry) => Promise<void>;
}
