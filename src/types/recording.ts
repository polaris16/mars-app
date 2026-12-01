export interface RecordingSession {
  id: number;
  topic_id: number;
  topic_title: string | null;
  title: string;
  is_favorite: boolean;
  last_recorded_at: string | null;
  created_at: string;
  fragment_count: number;
  attachment_count: number;
  duration_ms: number;
  transcript_excerpt: string | null;
}

export interface RecordingAsset {
  id: number;
  purpose: string;
  media_type: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  duration_ms: number | null;
  sample_rate_hz: number | null;
  upload_status: string;
  created_at: string;
  download_url: string | null;
  url_expires_at: string | null;
}

export interface RecordingAttachment {
  id: number;
  session_id?: number;
  asset?: RecordingAsset | null;
  [key: string]: unknown;
}

export interface RecordingSTSAuthorization {
  type: 'sts';
  endpoint: string;
  AccessKeyId: string;
  AccessKeySecret: string;
  SecurityToken: string;
  Expiration: string;
  required_headers: Record<string, string>;
}

export interface AttachmentUploadAuthorizationItem {
  client_file_id: string;
  filename: string;
  media_type: 'image' | 'video' | 'audio';
  content_type: string;
  size_bytes: number;
  sha256: string;
}

export interface AttachmentUploadAuthorizationResult {
  client_file_id: string;
  status: 'upload_required' | 'reused' | string;
  asset_id: number;
  provider?: string;
  region?: string;
  bucket?: string;
  object_key?: string;
  expires_at?: string | null;
  authorization?: RecordingSTSAuthorization;
}

export interface AttachmentUploadAuthorizationResponse {
  items: AttachmentUploadAuthorizationResult[];
}

export interface RecordingFragment {
  id: number;
  session_id: number;
  sequence_no: number;
  contributor_id: number;
  source_type: string;
  source_asset: RecordingAsset | null;
  content_text: string | null;
  transcript_raw: string | null;
  transcript_edited: string | null;
  recorded_at: string | null;
  attachments: RecordingAttachment[];
}

export interface RecordingSessionDetail extends RecordingSession {
  visibility: string | null;
  fragments: RecordingFragment[];
}

export interface CreateRecordingSessionRequest {
  topic_id: number;
  title: string;
  visibility: string;
}

export interface RecordingSourceUploadRequest {
  client_file_id: string;
  purpose: 'recording';
  filename: string;
  media_type: 'audio';
  content_type: string;
  size_bytes: number;
  sha256: string;
  preferred_region?: string;
}

export interface RecordingSourceUploadAuthorization {
  status: 'upload_required' | string;
  client_file_id: string;
  asset_id: number;
  provider: string;
  region: string;
  bucket: string;
  object_key: string;
  expires_at: string;
  authorization: RecordingSTSAuthorization;
}

export interface CompleteRecordingSourceUploadRequest {
  upload_url: string;
  etag: string;
  version_id: string;
  duration_ms: number;
  sample_rate_hz: number;
  client_file_id: string;
}

export interface CreateRecordingFragmentRequest {
  source_type: 'audio';
  source_asset_id: number;
  recorded_at: string;
}

export interface RecordingSourceUploadCompleteResponse {
  status?: string;
  asset_id?: number;
  client_file_id?: string;
  fragment?: RecordingFragment;
  [key: string]: unknown;
}

export interface RecordingSessionsResponse {
  page: number;
  page_size: number;
  total: number;
  items: RecordingSession[];
}
