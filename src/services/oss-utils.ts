import * as Crypto from 'expo-crypto';
import { File, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';
import type { RecordingPutAuthorization, RecordingSTSAuthorization } from '@/types/recording';

export interface OssStsUploadAuthorization {
  bucket: string;
  object_key: string;
  authorization: RecordingSTSAuthorization;
}

export interface OssUploadReceipt {
  uploadUrl: string;
  etag: string;
  versionId?: string;
}

export class OssUploadError extends Error {
  readonly retryable: boolean;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.retryable = status === 0 || status === 408 || status === 429 || status >= 500 ||
      ['SecurityTokenExpired', 'InvalidSecurityToken', 'RequestExpired', 'ExpiredToken', 'RequestTimeTooSkewed'].includes(code ?? '');
  }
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

async function buildOssPostRequest(
  authorization: OssStsUploadAuthorization,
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
  const signature = await hmacSha1Base64(authorization.authorization.AccessKeySecret, policy);
  return {
    uploadUrl,
    objectKey,
    policy,
    signature,
    accessKeyId: authorization.authorization.AccessKeyId,
    securityToken: authorization.authorization.SecurityToken,
    contentType: getHeader(authorization.authorization.required_headers, 'Content-Type') ?? contentType,
  };
}

export async function sha256File(file: File): Promise<string> {
  if (Platform.OS === 'web') {
    const response = await fetch(file.uri);
    if (!response.ok) throw new Error(`读取文件失败 (${response.status})`);
    const buffer = await response.arrayBuffer();
    return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', buffer)), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return file.digest('SHA-256');
}

/** 非 STS 存储目标返回一次性 PUT 地址。确认仅需素材编号，签名地址不落盘。 */
export async function uploadFileWithSignedPut(
  file: File | Blob,
  authorization: RecordingPutAuthorization,
  signal: AbortSignal,
): Promise<void> {
  const { upload_url: url, required_headers: headers } = authorization;
  const response = 'upload' in file
    ? await file.upload(url, { httpMethod: 'PUT', uploadType: UploadType.BINARY_CONTENT, headers, signal })
    : await fetch(url, { method: 'PUT', headers, body: file, signal });
  if (response.status >= 200 && response.status < 300) return;
  // 上一次 PUT 的响应丢失时，禁止覆盖的对象会返回 412。交给 batch-complete 校验大小和摘要。
  if (response.status === 412 && getHeader(headers, 'If-None-Match') === '*') return;
  const body = 'text' in response ? await response.text() : response.body;
  const code = body.match(/<Code>([^<]+)<\/Code>/i)?.[1];
  throw new OssUploadError(`录音上传失败 (${response.status})`, response.status, code);
}

export async function uploadFileToOss(
  file: File | Blob,
  authorization: OssStsUploadAuthorization,
  contentType: string,
  filename: string,
  signal?: AbortSignal,
): Promise<OssUploadReceipt> {
  if (file.size <= 0 || ('exists' in file && !file.exists)) throw new Error('上传文件不存在或为空。');
  const request = await buildOssPostRequest(authorization, contentType, file.size);
  let response: Awaited<ReturnType<File['upload']>>;

  if (Platform.OS === 'web') {
    // IndexedDB 中的录音已经是 Blob，pending-recording:// 不是 fetch 可访问的地址。
    let blob: Blob;
    if ('uri' in file) {
      const source = await fetch(file.uri, { signal });
      if (!source.ok) throw new Error(`读取文件失败 (${source.status})`);
      blob = await source.blob();
    } else {
      blob = file;
    }
    const formData = new FormData();
    formData.append('key', request.objectKey);
    formData.append('policy', request.policy);
    formData.append('OSSAccessKeyId', request.accessKeyId);
    formData.append('signature', request.signature);
    formData.append('x-oss-security-token', request.securityToken);
    formData.append('success_action_status', '200');
    formData.append('Content-Type', request.contentType);
    formData.append('file', blob, filename);
    const webResponse = await fetch(request.uploadUrl, { method: 'POST', body: formData, signal });
    response = {
      status: webResponse.status,
      body: webResponse.ok ? '' : await webResponse.text(),
      headers: Object.fromEntries(webResponse.headers.entries()),
    };
  } else {
    if (!('upload' in file)) throw new Error('无法读取本地上传文件。');
    response = await file.upload(request.uploadUrl, {
      signal,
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
  }

  if (response.status < 200 || response.status >= 300) {
    const code = response.body.match(/<Code>([^<]+)<\/Code>/i)?.[1];
    const message = response.body.match(/<Message>([^<]+)<\/Message>/i)?.[1];
    const endpoint = new URL(request.uploadUrl).host;
    const detail = [code, message, response.body && !code ? response.body.slice(0, 240) : ''].filter(Boolean).join('：');
    console.error('[oss-upload] request failed', {
      status: response.status,
      endpoint,
      bucket: authorization.bucket,
      objectKey: authorization.object_key,
      code,
      message,
    });
    throw new OssUploadError(
      `OSS 上传失败 (${response.status})，目标 ${endpoint} / ${authorization.bucket}${detail ? `：${detail}` : ''}`,
      response.status,
      code,
    );
  }
  const etag = getHeader(response.headers, 'etag') ?? '';
  return {
    uploadUrl: `${request.uploadUrl}${request.objectKey.split('/').map(encodeURIComponent).join('/')}`,
    etag,
    versionId: getHeader(response.headers, 'x-oss-version-id'),
  };
}
