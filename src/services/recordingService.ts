import type {
  AttachmentUploadAuthorization,
  AttachmentUploadAuthorizationItem,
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
import { File, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';
import { getPendingRecordingBlob } from '@/services/pending-recordings';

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

function utf8Bytes(value: string): Uint8Array {
  const encoded = encodeURIComponent(value);
  const bytes: number[] = [];
  for (let index = 0; index < encoded.length;) {
    if (encoded[index] === '%') {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16));
      index += 3;
    } else {
      bytes.push(encoded.charCodeAt(index));
      index += 1;
    }
  }
  return Uint8Array.from(bytes);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function base64Encode(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let encoded = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    encoded += alphabet[first >> 2];
    encoded += alphabet[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    encoded += second === undefined ? '=' : alphabet[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    encoded += third === undefined ? '=' : alphabet[third & 0x3f];
  }
  return encoded;
}

async function hmacSha1Base64(secret: string, value: string): Promise<string> {
  const blockSize = 64;
  let key = utf8Bytes(secret);
  if (key.length > blockSize) {
    key = new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA1, toArrayBuffer(key)));
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(key);
  const innerPad = paddedKey.map(byte => byte ^ 0x36);
  const outerPad = paddedKey.map(byte => byte ^ 0x5c);
  const innerHash = new Uint8Array(await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA1,
    toArrayBuffer(new Uint8Array([...innerPad, ...utf8Bytes(value)]))
  ));
  const signature = new Uint8Array(await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA1,
    toArrayBuffer(new Uint8Array([...outerPad, ...innerHash]))
  ));
  return base64Encode(signature);
}

function getHeader(headers: Record<string, string>, name: string): string | undefined {
  const target = name.toLowerCase();
  return Object.entries(headers).find(([key]) => key.toLowerCase() === target)?.[1];
}

function buildOssPostRequest(
  authorization: RecordingSourceUploadAuthorization,
  contentType: string,
  sizeBytes: number
) {
  const endpoint = new URL(authorization.authorization.endpoint);
  endpoint.hostname = `${authorization.bucket}.${endpoint.hostname}`;
  endpoint.pathname = '/';
  endpoint.search = '';
  endpoint.hash = '';
  const uploadUrl = endpoint.toString();
  const objectKey = authorization.object_key.startsWith(`${authorization.bucket}/`)
    ? authorization.object_key.slice(authorization.bucket.length + 1)
    : authorization.object_key;
  const policy = base64Encode(utf8Bytes(JSON.stringify({
    expiration: authorization.authorization.Expiration,
    conditions: [
      { bucket: authorization.bucket },
      { key: objectKey },
      { 'Content-Type': getHeader(authorization.authorization.required_headers, 'Content-Type') ?? contentType },
      { 'x-oss-security-token': authorization.authorization.SecurityToken },
      ['content-length-range', 0, sizeBytes],
    ],
  })));
  return hmacSha1Base64(authorization.authorization.AccessKeySecret, policy).then(signature => ({
    uploadUrl,
    objectKey,
    policy,
    signature,
    accessKeyId: authorization.authorization.AccessKeyId,
    securityToken: authorization.authorization.SecurityToken,
    contentType: getHeader(authorization.authorization.required_headers, 'Content-Type') ?? contentType,
  }));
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
        const request = await buildOssPostRequest(authorization, contentType, blob.size);
        const formData = new FormData();
        formData.append('key', request.objectKey);
        formData.append('policy', request.policy);
        formData.append('OSSAccessKeyId', request.accessKeyId);
        formData.append('signature', request.signature);
        formData.append('x-oss-security-token', request.securityToken);
        formData.append('success_action_status', '200');
        formData.append('Content-Type', request.contentType);
        formData.append('file', blob, filename);
        console.log('[recording-upload] OSS web multipart POST starting', {
          url: request.uploadUrl,
          sizeBytes: blob.size,
          contentType,
        });
        let response: Response;
        try {
          response = await fetch(request.uploadUrl, {
            method: 'POST',
            body: formData,
          });
        } catch (error) {
          console.error('[recording-upload] OSS web multipart POST network error', error);
          throw error;
        }
        const responseBody = response.ok ? '' : await response.text();
        console.log('[recording-upload] OSS web multipart POST response', {
          status: response.status,
          ok: response.ok,
          headers: Object.fromEntries(response.headers.entries()),
          body: responseBody,
        });
        if (!response.ok) throw new Error(`上传录音失败 (${response.status}): ${responseBody || 'OSS 未返回错误详情'}`);
        const etag = response.headers.get('etag');
        return {
          uploadUrl: `${request.uploadUrl}${request.objectKey.split('/').map(encodeURIComponent).join('/')}`,
          etag: etag ?? '',
          versionId: response.headers.get('x-oss-version-id') ?? 'v1',
        };
      },
    };
  }

  const file = new File(uri);
  if (!file.exists) throw new Error('找不到本地录音文件。');
  if (file.size <= 0) throw new Error('录音文件为空。');
  const contentType = 'audio/m4a';

  return {
    filename: file.name || filenameFromUri(uri, 'm4a'),
    contentType,
    sizeBytes: file.size,
    sha256: await file.digest('SHA-256'),
    upload: async authorization => {
      const request = await buildOssPostRequest(authorization, contentType, file.size);
      console.log('[recording-upload] OSS native multipart POST starting', {
        url: request.uploadUrl,
        sizeBytes: file.size,
        contentType,
      });
      let response: Awaited<ReturnType<typeof file.upload>>;
      try {
        response = await file.upload(request.uploadUrl, {
          httpMethod: 'POST',
          uploadType: UploadType.MULTIPART,
          mimeType: contentType,
          fieldName: 'file',
          parameters: {
            key: request.objectKey,
            policy: request.policy,
            OSSAccessKeyId: request.accessKeyId,
            signature: request.signature,
            'x-oss-security-token': request.securityToken,
            success_action_status: '200',
            'Content-Type': request.contentType,
          },
        });
      } catch (error) {
        console.error('[recording-upload] OSS native multipart POST error', error);
        throw error;
      }
      console.log('[recording-upload] OSS native multipart POST response', {
        status: response.status,
        headers: response.headers,
      });
      if (response.status < 200 || response.status >= 300) {
        const responseBody = response.body;
        console.error('[recording-upload] OSS native multipart POST error body', responseBody);
        throw new Error(`上传录音失败 (${response.status}): ${responseBody || 'OSS 未返回错误详情'}`);
      }
      const etag = getHeader(response.headers, 'etag');
      return {
        uploadUrl: `${request.uploadUrl}${request.objectKey.split('/').map(encodeURIComponent).join('/')}`,
        etag: etag ?? '',
        versionId: getHeader(response.headers, 'x-oss-version-id') ?? 'v1',
      };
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
  items: AttachmentUploadAuthorizationItem[]
): Promise<{ items: AttachmentUploadAuthorization[] }> {
  return post(`/api/recording-sessions/${encodeURIComponent(String(sessionId))}/attachments/batch-upload-authorizations`, { items });
}

export function completeAndAttachRecordingAssets(
  sessionId: number | string,
  items: { client_file_id: string; asset_id: number }[]
): Promise<unknown> {
  return post(`/api/recording-sessions/${encodeURIComponent(String(sessionId))}/attachments/batch-complete-and-attach`, {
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
