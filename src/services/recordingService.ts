import { sha256File, uploadFileToOss } from '@/services/oss-utils';
import {
    getPendingRecordingBlob,
    updatePendingRecording,
    type PendingRecordingEntry,
} from '@/services/pending-recordings';
import {
    RECORDING_STS_TOKEN_VALIDITY_MS,
    RECORDING_UPLOAD_RETRY_INTERVAL_MS,
} from '@/services/recording-upload-config';
import type {
    AttachmentUploadAuthorizationItem,
    AttachmentUploadAuthorizationResponse,
    MaterialUploadAuthorizationRequest,
    MaterialUploadAuthorizationResponse,
    MaterialUploadBatchCompleteRequest,
    RecordingAttachment,
    RecordingSession,
    RecordingSessionDetail,
    RecordingSessionsResponse,
    RecordingSourceUploadAuthorization,
    RecordingSourceUploadCompleteResponse,
    RecordingSourceUploadRequest
} from '@/types/recording';
import { delete as deleteRequest, get, post } from '@/utils';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

interface LocalRecordingFile {
  filename: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  upload: (authorization: RecordingSourceUploadAuthorization) => Promise<UploadReceipt>;
}

interface UploadReceipt {
  uploadUrl: string;
  etag: string;
  versionId: string;
}

function filenameFromUri(uri: string, fallbackExtension: string): string {
  const lastSegment = uri.split(/[/?#]/).filter(Boolean).at(-1);
  if (!lastSegment || lastSegment.startsWith('blob:')) return `recording-${Date.now()}.${fallbackExtension}`;
  try {
    return decodeURIComponent(lastSegment);
  } catch {
    return lastSegment;
  }
}

function formatSha256(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
}

const AUTHORIZATION_RETRY_INTERVAL_MS = 60_000;
const MAX_UPLOAD_RETRIES_PER_AUTHORIZATION = 5;
const TOKEN_EXPIRY_SAFETY_MS = 15_000;
const DEFAULT_RECORDING_SAMPLE_RATE_HZ = 44_100;

function wait(milliseconds: number) {
  return new Promise<void>(resolve => setTimeout(resolve, milliseconds));
}

async function waitForPendingRetry(entry: PendingRecordingEntry, intervalMs: number) {
  const nextAttemptAt = Date.now() + intervalMs;
  let updatedEntry: PendingRecordingEntry = { ...entry, nextAttemptAt };
  await updatePendingRecording(updatedEntry);
  await wait(intervalMs);
  const { nextAttemptAt: _nextAttemptAt, ...entryWithoutNextAttempt } = updatedEntry;
  updatedEntry = entryWithoutNextAttempt;
  await updatePendingRecording(updatedEntry);
  return updatedEntry;
}

async function inspectRecordingFile(uri: string): Promise<LocalRecordingFile> {
  if (Platform.OS === 'web') {
    const pendingId = uri.startsWith('pending-recording://') ? uri.slice('pending-recording://'.length) : null;
    let blob: Blob;
    if (pendingId) {
      const storedBlob = await getPendingRecordingBlob(pendingId);
      if (!storedBlob) throw new Error('找不到已保存的本地录音文件。');
      blob = storedBlob;
    } else {
      const fileResponse = await fetch(uri);
      if (!fileResponse.ok) throw new Error(`读取本地录音失败 (${fileResponse.status})`);
      blob = await fileResponse.blob();
    }
    if (blob.size <= 0) throw new Error('录音文件为空。');
    if (!globalThis.crypto?.subtle) throw new Error('当前浏览器环境不支持计算录音文件校验值。');
    const sha256 = formatSha256(await globalThis.crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
    const contentType = (blob.type || 'audio/webm').split(';', 1)[0];
    const extension = contentType.includes('webm') ? 'webm' : 'm4a';
    const uriFilename = filenameFromUri(uri, extension);
    const filename = /\.[a-z0-9]{2,5}$/i.test(uriFilename)
      ? uriFilename
      : `recording-${Date.now()}.${extension}`;
    return {
      filename,
      contentType,
      sizeBytes: blob.size,
      sha256,
      upload: async authorization => {
        console.log('[recording-upload] OSS web multipart POST starting', {
          filename,
          sizeBytes: blob.size,
          contentType,
        });
        let receipt: UploadReceipt;
        try {
          receipt = await uploadFileToOss(
            new File(uri),
            authorization,
            contentType,
            filename
          );
        } catch (error) {
          console.error('[recording-upload] OSS web multipart POST network error', error);
          throw error;
        }
        console.log('[recording-upload] OSS web multipart POST response', {
          etag: receipt.etag,
          versionId: receipt.versionId,
        });
        return receipt;
      },
    };
  }

  const file = new File(uri);
  if (!file.exists) throw new Error('找不到本地录音文件。');
  if (file.size <= 0) throw new Error('录音文件为空。');
  const contentType = 'audio/m4a';
  const filename = file.name || filenameFromUri(uri, 'm4a');

  return {
    filename,
    contentType,
    sizeBytes: file.size,
    sha256: await sha256File(file),
    upload: async authorization => {
      console.log('[recording-upload] OSS native multipart POST starting', {
        filename,
        sizeBytes: file.size,
        contentType,
      });
      try {
        const receipt = await uploadFileToOss(file, authorization, contentType, filename);
        console.log('[recording-upload] OSS native multipart POST response', {
          etag: receipt.etag,
          versionId: receipt.versionId,
        });
        return receipt;
      } catch (error) {
        console.error('[recording-upload] OSS native multipart POST error', error);
        throw error;
      }
    },
  };
}

async function runPendingRecordingUpload(
  originalEntry: PendingRecordingEntry
): Promise<RecordingSourceUploadCompleteResponse> {
  const localFile = await inspectRecordingFile(originalEntry.uri);
  let entry: PendingRecordingEntry = {
    ...originalEntry,
    sampleRateHz: originalEntry.sampleRateHz || DEFAULT_RECORDING_SAMPLE_RATE_HZ,
    clientFileId: originalEntry.clientFileId ?? Crypto.randomUUID(),
    stage: originalEntry.stage ?? 'authorize',
    uploadRetryCount: originalEntry.uploadRetryCount ?? 0,
  };
  let authorization: RecordingSourceUploadAuthorization | null = null;

  if (entry.nextAttemptAt && entry.nextAttemptAt > Date.now()) {
    await wait(entry.nextAttemptAt - Date.now());
    entry = { ...entry, nextAttemptAt: undefined };
  }

  if (entry.stage === 'upload') {
    entry = {
      ...entry,
      stage: 'authorize',
      assetId: undefined,
      uploadRetryCount: 0,
      authorizationExpiresAt: undefined,
      uploadReceipt: undefined,
    };
  }
  await updatePendingRecording(entry);

  while (true) {
    if (entry.stage === 'authorize') {
      const item: RecordingSourceUploadRequest = {
        client_file_id: entry.clientFileId!,
        purpose: 'recording',
        filename: localFile.filename,
        media_type: 'audio',
        content_type: localFile.contentType,
        size_bytes: localFile.sizeBytes,
        sha256: localFile.sha256,
        preferred_region: 'cn-beijing',
      };
      const request: MaterialUploadAuthorizationRequest = {
        items: [item],
        ...(entry.sessionId != null ? { session_id: entry.sessionId } : {}),
        ...(entry.topicId != null ? { topic_id: entry.topicId } : {}),
        duplicate_mode: 'ask',
      };
      try {
        const response = await post<MaterialUploadAuthorizationResponse>(
          '/api/v2/recording-sessions/material-uploads/batch',
          request
        );
        if (!Number.isFinite(response.session_id)) {
          throw new Error('服务器未返回有效的录音会话 ID。');
        }

        const result = response.items.find(current => current.client_file_id === entry.clientFileId);
        if (!result || !Number.isFinite(result.asset_id)) {
          throw new Error('服务器返回的录音上传授权信息无效。');
        }

        entry = { ...entry, sessionId: response.session_id };

        if (result.status === 'reused') {
          await updatePendingRecording(entry);
          return {
            status: 'reused',
            asset_id: result.asset_id,
            client_file_id: entry.clientFileId,
            session_id: response.session_id,
          };
        }

        if (result.status !== 'upload_required' || !result.authorization || result.authorization.type !== 'sts') {
          throw new Error('服务器返回的录音上传授权信息无效。');
        }

        authorization = {
          status: result.status,
          client_file_id: result.client_file_id,
          asset_id: result.asset_id,
          provider: result.provider,
          region: result.region,
          bucket: result.bucket,
          object_key: result.object_key,
          expires_at: result.expires_at,
          authorization: result.authorization,
        };
        const returnedExpirations = [result.expires_at, result.authorization.Expiration]
          .map(value => Date.parse(value))
          .filter(value => Number.isFinite(value));
        const serverExpiry = returnedExpirations.length ? Math.min(...returnedExpirations) : Number.POSITIVE_INFINITY;
        const configuredExpiry = Date.now() + RECORDING_STS_TOKEN_VALIDITY_MS;
        const expiresAt = new Date(Math.min(serverExpiry, configuredExpiry)).toISOString();
        entry = {
          ...entry,
          stage: 'upload',
          assetId: result.asset_id,
          uploadRetryCount: 0,
          authorizationExpiresAt: expiresAt,
          uploadReceipt: undefined,
          nextAttemptAt: undefined,
        };
        await updatePendingRecording(entry);
      } catch {
        entry = await waitForPendingRetry(entry, AUTHORIZATION_RETRY_INTERVAL_MS);
      }
      continue;
    }

    if (entry.stage === 'upload') {
      const expiration = entry.authorizationExpiresAt ? Date.parse(entry.authorizationExpiresAt) : 0;
      if (!authorization || !entry.assetId || expiration <= Date.now() + TOKEN_EXPIRY_SAFETY_MS) {
        entry = { ...entry, stage: 'authorize', assetId: undefined, uploadRetryCount: 0, authorizationExpiresAt: undefined };
        await updatePendingRecording(entry);
        authorization = null;
        continue;
      }

      try {
        const receipt = await localFile.upload(authorization);
        entry = { ...entry, stage: 'complete', uploadReceipt: receipt };
        await updatePendingRecording(entry);
      } catch {
        const retryCount = entry.uploadRetryCount ?? 0;
        if (retryCount >= MAX_UPLOAD_RETRIES_PER_AUTHORIZATION) {
          entry = { ...entry, stage: 'authorize', assetId: undefined, uploadRetryCount: 0, authorizationExpiresAt: undefined, uploadReceipt: undefined };
          authorization = null;
          await updatePendingRecording(entry);
          continue;
        }
        entry = { ...entry, uploadRetryCount: retryCount + 1 };
        await updatePendingRecording(entry);
        entry = await waitForPendingRetry(entry, RECORDING_UPLOAD_RETRY_INTERVAL_MS);
      }
      continue;
    }

    if (entry.stage === 'complete') {
      if (entry.sessionId == null || !entry.assetId || !entry.uploadReceipt) {
        entry = { ...entry, stage: 'authorize', assetId: undefined, uploadRetryCount: 0 };
        await updatePendingRecording(entry);
        authorization = null;
        continue;
      }
      const completeRequest: MaterialUploadBatchCompleteRequest = {
        items: [
          {
            upload_url: entry.uploadReceipt.uploadUrl,
            etag: entry.uploadReceipt.etag,
            version_id: entry.uploadReceipt.versionId,
            duration_ms: Math.max(0, Math.round(entry.durationMillis)),
            sample_rate_hz: entry.sampleRateHz,
            client_file_id: entry.clientFileId!,
            purpose: 'recording',
            asset_id: entry.assetId,
          },
        ],
        duplicate_mode: 'ask',
        ...(entry.sessionId != null ? { session_id: entry.sessionId } : {}),
        ...(entry.topicId != null ? { topic_id: entry.topicId } : {}),
      };
      try {
        const response = await post<RecordingSourceUploadCompleteResponse>(
          '/api/v2/recording-sessions/material-uploads/batch-complete',
          completeRequest
        );
        const effectiveSessionId = response.session_id
          ?? response.effective_session_id
          ?? entry.sessionId;
        const responseFragment = response.fragment
          ?? response.items?.find(item => item.fragment)?.fragment;

        entry = {
          ...entry,
          sessionId: effectiveSessionId,
          stage: 'fragment',
        };
        await updatePendingRecording(entry);

        if (effectiveSessionId != null && responseFragment) {
          return { fragment: responseFragment, session_id: effectiveSessionId };
        }

        return {
          status: 'completed',
          asset_id: entry.assetId,
          client_file_id: entry.clientFileId,
          session_id: effectiveSessionId,
        };
      } catch {
        entry = await waitForPendingRetry(entry, RECORDING_UPLOAD_RETRY_INTERVAL_MS);
      }
      continue;
    }

    if (entry.sessionId == null || !entry.assetId) {
      entry = { ...entry, stage: 'authorize', uploadRetryCount: 0 };
      await updatePendingRecording(entry);
      authorization = null;
      continue;
    }
  }
}

const pendingUploadJobs = new Map<string, Promise<RecordingSourceUploadCompleteResponse>>();

export function processPendingRecordingUpload(
  entry: PendingRecordingEntry
): Promise<RecordingSourceUploadCompleteResponse> {
  const existingJob = pendingUploadJobs.get(entry.id);
  if (existingJob) return existingJob;

  const job = runPendingRecordingUpload(entry).finally(() => pendingUploadJobs.delete(entry.id));
  pendingUploadJobs.set(entry.id, job);
  return job;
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
