import type {
  ProductCategoryResponse,
  ProductExperiencePhoto,
  ProductExperiencePreview,
  ProductPageResponse,
  ProductPhotoUploadAuthorizationRequest,
  ProductPhotoUploadAuthorizationResponse,
} from '@/types/product';
import { get, post } from '@/utils';
import * as Crypto from 'expo-crypto';
import { File, UploadType } from 'expo-file-system';

export const TRY_ON_PAGE_SIZE = 20;

export function getTryOnCategories(): Promise<ProductCategoryResponse> {
  return get<ProductCategoryResponse>('/api/products/categories?mode=try_on');
}

export function getTryOnProducts(
  page: number = 1,
  pageSize: number = TRY_ON_PAGE_SIZE
): Promise<ProductPageResponse> {
  return get<ProductPageResponse>(
    `/api/products?sort=default&paginate=true&page=${page}&page_size=${pageSize}`
  );
}

export async function uploadTryOnPhoto(uri: string, filename?: string | null, mimeType?: string | null) {
  const file = new File(uri);
  if (!file.exists || file.size <= 0) throw new Error('无法读取所选照片。');

  const normalizedMimeType = mimeType?.startsWith('image/') ? mimeType : 'image/jpeg';
  const normalizedFilename = filename || file.name || `try-on-${Date.now()}.${normalizedMimeType === 'image/png' ? 'png' : 'jpg'}`;
  const authorizationRequest: ProductPhotoUploadAuthorizationRequest = {
    filename: normalizedFilename,
    content_type: normalizedMimeType,
    size_bytes: file.size,
    sha256: await file.digest('SHA-256'),
  };
  const authorization = await post<ProductPhotoUploadAuthorizationResponse>(
    '/api/v2/product-experiences/photo-upload-authorizations',
    authorizationRequest
  );
  const upload = await file.upload(authorization.upload_url, {
    httpMethod: 'PUT',
    uploadType: UploadType.BINARY_CONTENT,
    headers: authorization.required_headers,
    mimeType: normalizedMimeType,
  });
  if (upload.status < 200 || upload.status >= 300) throw new Error(`照片上传失败 (${upload.status})`);

  return post<ProductExperiencePhoto>(`/api/product-experiences/photos/${authorization.photo_id}/complete`);
}

export function createTryOnPreview(photoId: number, productId: number, productVersionId: number, idempotencyKey: string) {
  return post<ProductExperiencePreview>('/api/v2/product-experiences/previews', {
    photo_id: photoId,
    product_id: productId,
    product_version_id: productVersionId,
    mode: 'try_on',
  }, { headers: { 'Idempotency-Key': idempotencyKey } });
}

export function getTryOnPreview(previewId: number) {
  return get<ProductExperiencePreview>(`/api/v2/product-experiences/previews/${previewId}`);
}

export function createTryOnIdempotencyKey() {
  return Crypto.randomUUID();
}
