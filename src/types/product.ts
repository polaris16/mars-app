export interface ProductCategory {
  category_id: number;
  code: string;
  name: string;
  sort_order: number;
  is_enabled: boolean;
}

export interface Product {
  product_id: number;
  product_version_id: number;
  name: string;
  category_id: number;
  generation_modes: string[];
  price_minor: number;
  currency: string;
  cover?: { image_url?: string } | null;
}

export interface ProductCategoryResponse {
  items: ProductCategory[];
}

export interface ProductPageResponse {
  items: Product[];
  page: number;
  page_size: number;
  total: number;
}

export interface ProductPhotoUploadAuthorizationRequest {
  filename: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
}

export interface ProductPhotoUploadAuthorizationResponse {
  photo_id: number;
  upload_url: string;
  required_headers: Record<string, string>;
  url_expires_at: string;
}

export interface ProductExperiencePhoto {
  image_url: string;
  url_expires_at: string;
  width_px: number;
  height_px: number;
  photo_id: number;
  status: string;
}

export interface ProductExperienceQuota {
  remaining_benefit_count: number;
  preview_limit: number;
  preview_used: number;
  preview_pending: number;
  preview_remaining: number;
  round_expires_at: string;
}

export interface ProductExperiencePreview {
  preview_id: number;
  status: 'queued' | 'processing' | 'succeeded' | 'failed' | string;
  preview_url: string | null;
  url_expires_at: string | null;
  output_available_until: string | null;
  width_px: number | null;
  height_px: number | null;
  error_code: string | null;
  quota?: ProductExperienceQuota;
}
