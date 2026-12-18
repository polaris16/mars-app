import type { InterestOption, UpdateMyProfileRequest, UpdateUserInterestsRequest } from '@/types/user';
import type { AvatarUploadAuthorization } from '@/types/recording';
import { get, patch, post, put } from '@/platform/http';
import { File } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { uploadFileToOss } from '@/services/oss-utils';

export function updateMyProfile(payload: UpdateMyProfileRequest): Promise<unknown> {
  return patch<unknown>('/api/users/me/profile', payload);
}

export function getInterests(): Promise<InterestOption[]> {
  return get<InterestOption[]>('/api/interests');
}

export function updateMyInterests(payload: UpdateUserInterestsRequest): Promise<unknown> {
  return put<unknown>('/api/users/me/interests', payload);
}

interface AvatarUploadCompleteResponse {
  asset_id: number;
  status: string;
  avatar_url: string;
}

export async function uploadMyAvatar(uri: string, mimeType?: string | null, filename?: string | null): Promise<string> {
  const file = new File(uri);
  if (!file.exists || file.size <= 0) throw new Error('无法读取裁切后的头像图片。');

  const filenameExtension = filename?.split('.').pop()?.toLowerCase();
  const contentType = mimeType?.startsWith('image/')
    ? mimeType
    : filenameExtension === 'png'
      ? 'image/png'
      : filenameExtension === 'webp'
        ? 'image/webp'
        : 'image/jpeg';
  const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpeg';
  const uploadFilename = filename || `avatar-${Date.now()}.${extension}`;
  const clientFileId = Crypto.randomUUID();
  const authorization = await post<AvatarUploadAuthorization>('/api/v2/users/me/avatar/upload-authorizations', {
    client_file_id: clientFileId,
    filename: uploadFilename,
    content_type: contentType,
    size_bytes: file.size,
    sha256: await file.digest('SHA-256'),
    preferred_region: 'cn-beijing',
  });

  if (authorization.status !== 'upload_required' || !authorization.authorization) {
    throw new Error('头像上传授权信息不完整。');
  }
  const receipt = await uploadFileToOss(file, {
    bucket: authorization.bucket,
    object_key: authorization.object_key,
    authorization: authorization.authorization,
  }, contentType, uploadFilename);

  const completed = await post<AvatarUploadCompleteResponse>('/api/v2/users/me/avatar/complete', {
    upload_url: receipt.uploadUrl,
    etag: receipt.etag,
    version_id: receipt.versionId,
    asset_id: authorization.asset_id,
    client_file_id: clientFileId,
  });
  return completed.avatar_url;
}
