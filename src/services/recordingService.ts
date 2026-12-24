import { ApiError, delete as deleteRequest, get, post } from '@/platform/http';
import { OssUploadError, sha256File, uploadFileToOss, uploadFileWithSignedPut } from '@/services/oss-utils';
import { getPendingRecordingBlob } from '@/services/pending-recordings';
import type { PendingRecordingEntry, SavedRecording } from '@/services/recording-task';
import { RECORDING_STS_TOKEN_VALIDITY_MS } from '@/services/recording-upload-config';
import type {
  AttachmentUploadAuthorizationItem,
  AttachmentUploadAuthorizationResponse,
  MaterialUploadAuthorizationRequest,
  MaterialUploadAuthorizationResponse,
  MaterialUploadBatchCompleteRequest,
  RecordingAttachment,
  RecordingGroupBy,
  RecordingPeriod,
  RecordingPeriodGroupsResponse,
  RecordingSession,
  RecordingSessionDetail,
  RecordingSessionsResponse,
  RecordingSourceUploadAuthorization,
  RecordingSourceUploadCompleteResponse,
  RecordingUploadFailure,
} from '@/types/recording';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

const MATERIALS = '/api/v2/recording-sessions/material-uploads';

export class RecordingSyncError extends Error {
  readonly action: 'retry' | 'login' | 'stop';

  constructor(message: string, action: RecordingSyncError['action'] = 'stop') {
    super(message);
    this.action = action;
  }
}

export function recordingSyncError(error: unknown): RecordingSyncError {
  if (error instanceof RecordingSyncError) return error;
  if (error instanceof ApiError) {
    const status = error.status;
    if (status === 401) return new RecordingSyncError('请重新登录后继续同步。', 'login');
    if (status && status < 500 && status !== 408 && status !== 429) {
      return new RecordingSyncError(error.message);
    }
  }
  if (error instanceof OssUploadError && !error.retryable) {
    return new RecordingSyncError('存储服务拒绝了上传，请检查后重试。');
  }
  return new RecordingSyncError('暂时无法同步，将自动重试。', 'retry');
}

function itemError(item: RecordingUploadFailure): RecordingSyncError {
  if (item.error?.code === 'authorization_expired' && item.error.retryable === false) {
    return new RecordingSyncError('服务端上传授权已失效，已保留本机录音。');
  }
  return new RecordingSyncError(item.error?.message || '无法保存录音。', item.error?.retryable ? 'retry' : 'stop');
}

async function inspectRecordingFile(entry: PendingRecordingEntry) {
  if (Platform.OS === 'web') {
    const file = await getPendingRecordingBlob(entry.ownerId, entry.id);
    if (!file?.size) throw new RecordingSyncError('本地录音文件不存在或为空。');
    if (!globalThis.crypto?.subtle) throw new RecordingSyncError('当前环境不支持计算文件校验值。');
    const hash = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const sha256 = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    const contentType = (file.type || 'audio/webm').split(';', 1)[0];
    return { file, contentType, sha256, extension: contentType.includes('webm') ? 'webm' : 'm4a' };
  }
  const file = new File(entry.uri);
  if (!file.exists || file.size <= 0) throw new RecordingSyncError('本地录音文件不存在或为空。');
  return { file, contentType: 'audio/m4a', sha256: await sha256File(file), extension: 'm4a' };
}

function isId(id: unknown): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

async function uploadRecordingFile(
  file: File | Blob, grant: RecordingSourceUploadAuthorization, contentType: string, filename: string, signal: AbortSignal,
) {
  const auth = grant.authorization;
  const invalid = new RecordingSyncError('服务器没有返回有效的上传凭证。');
  if (!auth?.required_headers) throw invalid;
  const expires = Math.min(
    Date.parse(grant.expires_at),
    auth.type === 'sts' ? Date.parse(auth.Expiration) : Infinity,
    Date.now() + RECORDING_STS_TOKEN_VALIDITY_MS,
  );
  if (!Number.isFinite(expires)) throw invalid;
  if (expires <= Date.now() + 15_000) throw new RecordingSyncError('上传凭证即将过期。', 'retry');
  if (auth.type === 'presigned_put') {
    if (!auth.upload_url) throw invalid;
    await uploadFileWithSignedPut(file, auth, signal);
    return;
  }
  if (auth.type !== 'sts' || !auth.endpoint || !grant.bucket || !grant.object_key ||
      !auth.AccessKeyId || !auth.AccessKeySecret || !auth.SecurityToken) throw invalid;
  return uploadFileToOss(file, { ...grant, authorization: auth }, contentType, filename, signal);
}

/**
 * 一次尝试，重试由应用队列统一安排。只落盘上传回执，不保存 STS 密钥。
 * 进程在 upload 阶段退出时重新申请同一个文件的凭证；complete 完全不依赖本地音频。
 */
export async function processPendingRecordingUpload(
  entry: PendingRecordingEntry,
  token: string,
  signal: AbortSignal,
  checkpoint: (next: PendingRecordingEntry) => Promise<void>,
): Promise<SavedRecording> {
  const options = { headers: { Authorization: `Bearer ${token}` }, signal };
  const clientId = entry.clientFileId;
  const topic = entry.topicId == null ? {} : { topic_id: entry.topicId };
  if (entry.stage !== 'complete') {
    const { file, contentType, sha256, extension } = await inspectRecordingFile(entry).catch(error => {
      if (error instanceof RecordingSyncError) throw error;
      throw new RecordingSyncError('无法读取本地录音，请检查文件后重试。');
    });
    const filename = `recording-${clientId}.${extension}`;
    const request: MaterialUploadAuthorizationRequest = {
      items: [{
        client_file_id: clientId, purpose: 'recording', filename, media_type: 'audio',
        content_type: contentType, size_bytes: file.size, sha256, preferred_region: 'cn-beijing',
      }],
      ...(entry.sessionId == null ? {} : { session_id: entry.sessionId }),
      ...topic,
      duplicate_mode: 'ask',
    };
    const response = await post<MaterialUploadAuthorizationResponse>(`${MATERIALS}/batch`, request, options);
    const sessionId = response?.session_id;
    if (!isId(sessionId)) throw new RecordingSyncError('录音授权结果不完整。', 'retry');
    if ((entry.sessionId != null && entry.sessionId !== sessionId) ||
        (entry.topicId != null && entry.topicId !== response.topic_id)) {
      throw new RecordingSyncError('服务器返回的录音会话不匹配。');
    }
    const grant = response.items?.find(item => item.client_file_id === clientId);
    if (!grant || grant.status === 'failed' || !isId(grant.asset_id)) {
      if (!entry.sessionId) await checkpoint({ ...entry, sessionId });
      if (grant?.status === 'failed') throw itemError(grant);
      throw new RecordingSyncError('录音授权结果不完整。', 'retry');
    }
    entry = { ...entry, sessionId, assetId: grant.asset_id, uploadReceipt: undefined };
    if (grant.status === 'upload_required') {
      await checkpoint({ ...entry, stage: 'upload' });
      entry.uploadReceipt = await uploadRecordingFile(file, grant, contentType, filename, signal);
    } else if (grant.status !== 'reused') {
      throw new RecordingSyncError('无法识别录音授权结果。');
    }
    // reused 表示已有同一份已确认的素材，仍需用原 client_file_id 幂等保存片段。
    entry = { ...entry, stage: 'complete' };
    await checkpoint(entry);
  }

  const { sessionId, assetId, uploadReceipt } = entry;
  if (!isId(sessionId) || !isId(assetId)) throw new RecordingSyncError('录音缺少会话或素材编号。');
  const request: MaterialUploadBatchCompleteRequest = {
    session_id: sessionId,
    ...topic,
    duplicate_mode: 'ask',
    items: [{
      client_file_id: clientId,
      asset_id: assetId,
      purpose: 'recording',
      upload_url: uploadReceipt?.uploadUrl || undefined,
      etag: uploadReceipt?.etag || undefined,
      version_id: uploadReceipt?.versionId || undefined,
      recorded_at: entry.recordedAt,
      duration_ms: Math.max(0, Math.round(entry.durationMillis)),
      sample_rate_hz: entry.sampleRateHz,
    }],
  };
  const response = await post<RecordingSourceUploadCompleteResponse>(`${MATERIALS}/batch-complete`, request, options);
  const saved = response?.items?.find(item => item.client_file_id === clientId);
  if (saved?.status === 'failed') throw itemError(saved);
  if (response?.session_id !== sessionId || saved?.status !== 'saved' ||
      saved.asset_id !== assetId || !isId(saved.fragment_id)) {
    throw new RecordingSyncError('未收到对应录音的保存确认。', 'retry');
  }
  return { ...entry, sessionId, assetId, fragmentId: saved.fragment_id };
}

export function getRecordingSessionDetail(sessionId: number | string): Promise<RecordingSessionDetail> {
  return get<RecordingSessionDetail>(`/api/recording-sessions/${encodeURIComponent(String(sessionId))}`);
}

export function getRecordingAttachments(sessionId: number | string): Promise<RecordingAttachment[]> {
  return get<RecordingAttachment[]>(`/api/recording-sessions/${encodeURIComponent(String(sessionId))}/attachments`);
}

export function requestAttachmentUploadAuthorizations(
  sessionId: number | string,
  items: AttachmentUploadAuthorizationItem[],
  preferredRegion?: string
): Promise<AttachmentUploadAuthorizationResponse> {
  return post(`/api/v2/recording-sessions/${encodeURIComponent(String(sessionId))}/attachment-uploads/batch`, {
    items,
    duplicate_mode: 'ask',
    ...(preferredRegion ? { preferred_region: preferredRegion } : {}),
  });
}

export function completeAndAttachRecordingAssets(
  sessionId: number | string,
  items: { client_file_id: string; asset_id: number }[]
): Promise<unknown> {
  return post(`/api/v2/recording-sessions/${encodeURIComponent(String(sessionId))}/attachment-uploads/batch-complete-and-attach`, {
    items,
    duplicate_mode: 'ask',
  });
}

export async function deleteRecordingAttachment(sessionId: number | string, attachmentId: number): Promise<void> {
  await deleteRequest(`/api/recording-sessions/${encodeURIComponent(String(sessionId))}/attachments/${attachmentId}`);
}

export async function deleteRecordingFragment(sessionId: number | string, fragmentId: number): Promise<void> {
  await deleteRequest(
    `/api/recording-sessions/${encodeURIComponent(String(sessionId))}/fragments/${encodeURIComponent(String(fragmentId))}`,
  );
}

export function createRecordingSession(sessionId: number | string): Promise<RecordingSession> {
  return post<RecordingSession>(`/api/topics/${encodeURIComponent(String(sessionId))}/start-recording`);
}

export function getRecordingSessions(
  page: number = 1,
  pageSize: number = 10
): Promise<RecordingSessionsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort: 'last_recorded_at',
    order: 'desc',
  });

  return get<RecordingSessionsResponse>(`/api/recording-sessions?${params.toString()}`);
}

export const RECORDING_HISTORY_TIME_ZONE = 'Asia/Shanghai';

function recordingHistoryQuery(page: number, pageSize: number) {
  return new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort: 'default',
    order: 'desc',
    paginate: 'true',
    time_zone: RECORDING_HISTORY_TIME_ZONE,
  });
}

export function getRecordingPeriodGroups(groupBy: RecordingGroupBy, page = 1, pageSize = 20) {
  const params = recordingHistoryQuery(page, pageSize);
  params.set('group_by', groupBy);
  return get<RecordingPeriodGroupsResponse>(`/api/recording-sessions?${params.toString()}`);
}

export function getRecordingPeriodSessions(period: RecordingPeriod, page = 1, pageSize = 20) {
  const params = recordingHistoryQuery(page, pageSize);
  params.set('year', String(period.year));
  if (period.month != null) params.set('month', String(period.month));
  return get<RecordingSessionsResponse>(`/api/recording-sessions?${params.toString()}`);
}
