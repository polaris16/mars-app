export interface RecordingSession {
  session_id: number;
  session_kind: string;
  topic_id: number | null;
  topic_title: string | null;
  title: string | null;
  is_favorite: boolean;
  visibility: string | null;
  last_recorded_at: string | null;
  created_at: string | null;
  fragment_count: number;
  attachment_count: number;
  duration_ms: number;
  transcript_excerpt?: string | null;
}

export interface RecordingAsset {
  asset_id: number;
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
  attachment_id: number;
  session_id: number;
  fragment_id: number | null;
  contributor_id: number;
  asset: RecordingAsset | null;
  caption: string | null;
  sort_order: number;
  created_at: string;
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

export interface RecordingPutAuthorization {
  type: 'presigned_put';
  upload_url: string;
  required_headers: Record<string, string>;
}

export interface AvatarUploadAuthorization {
  status: 'upload_required' | 'reused' | string;
  client_file_id: string;
  asset_id: number;
  provider: string;
  region: string;
  bucket: string;
  object_key: string;
  expires_at: string | null;
  authorization?: RecordingSTSAuthorization;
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
  provider: string;
  region: string;
  bucket: string;
  object_key: string;
  expires_at: string | null;
  authorization?: RecordingSTSAuthorization;
}

export interface AttachmentUploadAuthorizationResponse {
  items: AttachmentUploadAuthorizationResult[];
}

export interface RecordingFragment {
  fragment_id: number;
  session_id: number;
  sequence_no: number;
  contributor_id: number;
  source_type: string;
  is_private: boolean;
  source_asset: RecordingAsset | null;
  content_text: string | null;
  transcript_raw: string | null;
  transcript_edited: string | null;
  recorded_at: string;
  attachments: RecordingAttachment[];
}


export interface RecordingSessionDetail extends RecordingSession {
  fragments: RecordingFragment[];
}

export interface CreateRecordingSessionRequest {
  topic_id: number;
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

export interface MaterialUploadAuthorizationRequest {
  items: RecordingSourceUploadRequest[];
  session_id?: number;
  topic_id?: number;
  duplicate_mode: 'ask';
}

export interface RecordingUploadFailure {
  client_file_id: string;
  status: 'failed';
  error: { code: string; message: string; retryable: boolean };
}

export interface MaterialUploadAuthorizationResponse {
  items: (RecordingSourceUploadAuthorization | RecordingUploadFailure | {
    status: 'reused';
    client_file_id: string;
    asset_id: number;
  })[];
  session_id: number;
  topic_id: number | null;
}

export interface RecordingSourceUploadAuthorization {
  status: 'upload_required';
  client_file_id: string;
  asset_id: number;
  provider: string;
  region: string;
  bucket: string;
  object_key: string;
  expires_at: string;
  authorization: RecordingSTSAuthorization | RecordingPutAuthorization;
}

export interface MaterialUploadBatchCompleteItem {
  upload_url?: string;
  etag?: string;
  version_id?: string;
  recorded_at?: string;
  duration_ms: number;
  sample_rate_hz: number;
  client_file_id: string;
  purpose: 'recording';
  asset_id: number;
}

export interface MaterialUploadBatchCompleteRequest {
  items: MaterialUploadBatchCompleteItem[];
  duplicate_mode: 'ask';
  session_id: number;
  topic_id?: number;
}

export interface RecordingSourceUploadCompleteResponse {
  session_id: number;
  topic_id: number | null;
  items: (RecordingUploadFailure | {
    status: 'saved';
    client_file_id: string;
    asset_id: number;
    fragment_id: number;
  })[];
}

export interface RecordingSessionsResponse {
  page: number;
  page_size: number;
  total: number;
  items: RecordingSession[];
}

export type RecordingGroupBy = 'month' | 'year';

export type RecordingPeriod = { year: number; month?: number };

export interface RecordingPeriodGroup extends RecordingPeriod {
  session_count: number;
}

export interface RecordingPeriodGroupsResponse {
  page: number;
  page_size: number;
  total: number;
  group_by: RecordingGroupBy;
  items: RecordingPeriodGroup[];
  session_total: number;
}

export interface RecordingItem {
  local_id: string;
  fragment_id: number | null;
  session_id: number | null;
  sequence_no: number | null;
  contributor_id: number | null;
  source_type: 'audio' | string;
  is_private: boolean;
  source_asset: RecordingAsset | null;
  content_text: string | null;
  transcript_raw: string | null;
  transcript_edited: string | null;
  recorded_at: string;
  attachments: RecordingAttachment[];
  title: string;
  time: string;
  recordedAt: string;
  duration: string;
  durationMillis: number;
  uri: string;
  waveform: number[];
  pendingAssetId?: number;
  uploadStatus?: 'uploading' | 'waiting' | 'paused' | 'failed';
  uploadError?: string;
}
