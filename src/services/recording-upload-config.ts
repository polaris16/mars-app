/** Delay after an OSS upload or persistence-stage failure before retrying. */
export const RECORDING_UPLOAD_RETRY_INTERVAL_MS = 180_000;

/** Local ceiling for STS validity; an earlier server expiration always wins. */
export const RECORDING_STS_TOKEN_VALIDITY_MS = 900_000;
