import { sha256File, uploadFileToOss } from '@/services/oss-utils';
import { getPendingRecordingBlob } from '@/services/pending-recordings';
import type {
  AttachmentUploadAuthorizationItem,
  AttachmentUploadAuthorizationResponse,
  CompleteRecordingSourceUploadRequest,
  CreateRecordingFragmentRequest,
  CreateRecordingSessionRequest,
  RecordingAttachment,
  RecordingFragment,
  RecordingSession,
  RecordingSessionDetail,
  RecordingSessionsResponse,
  RecordingSourceUploadAuthorization,
  RecordingSourceUploadCompleteResponse,
  RecordingSourceUploadRequest,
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

export async function uploadRecordingToSession(input: {
  sessionId: number;
  fileUri: string;
  durationMs: number;
  sampleRateHz: number;
  recordedAt?: string;
}): Promise<RecordingSourceUploadCompleteResponse> {
  const localFile = await inspectRecordingFile(input.fileUri);
  const clientFileId = Crypto.randomUUID();
  const authorizationRequest: RecordingSourceUploadRequest = {
    client_file_id: clientFileId,
    purpose: 'recording',
    filename: localFile.filename,
    media_type: 'audio',
    content_type: localFile.contentType,
    size_bytes: localFile.sizeBytes,
    sha256: localFile.sha256,
  };
  const authorization = await post<RecordingSourceUploadAuthorization>(
    `/api/v2/recording-sessions/${input.sessionId}/source-uploads`,
    authorizationRequest
  );
  if (!authorization.authorization || authorization.authorization.type !== 'sts' || !authorization.asset_id) {
    throw new Error('服务器返回的录音上传授权信息无效。');
  }

  const uploadReceipt = await localFile.upload(authorization);
  const completeRequest: CompleteRecordingSourceUploadRequest = {
    upload_url: uploadReceipt.uploadUrl,
    etag: uploadReceipt.etag,
    version_id: uploadReceipt.versionId,
    duration_ms: Math.max(0, Math.round(input.durationMs)),
    sample_rate_hz: input.sampleRateHz,
    client_file_id: clientFileId,
  };
  const completion = await post<RecordingSourceUploadCompleteResponse>(
    `/api/v2/recording-sessions/${input.sessionId}/source-uploads/${authorization.asset_id}/complete`,
    completeRequest
  );
  const fragmentRequest: CreateRecordingFragmentRequest = {
    source_type: 'audio',
    source_asset_id: authorization.asset_id,
    recorded_at: input.recordedAt ?? new Date().toISOString(),
  };
  const fragment = await post<RecordingFragment>(
    `/api/recording-sessions/${input.sessionId}/fragments`,
    fragmentRequest
  );
  return { ...completion, fragment };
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

export function createRecordingSession(payload: CreateRecordingSessionRequest): Promise<RecordingSession> {
  return post<RecordingSession>('/api/recording-sessions', payload);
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
