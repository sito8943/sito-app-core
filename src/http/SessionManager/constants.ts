/** Refresh the access token this long before it expires */
export const DEFAULT_REFRESH_MARGIN_MS = 60_000;

/** Refresh responses that mean the refresh token is no longer usable */
export const DEFINITIVE_REFRESH_FAILURE_STATUSES: readonly number[] = [400, 401, 403];

/** Refresh responses worth retrying: the server or network may recover */
export const RETRYABLE_REFRESH_FAILURE_STATUSES: readonly number[] = [
  0, 408, 425, 429, 500, 502, 503, 504,
];

/** Retries after the first failed refresh attempt */
export const DEFAULT_REFRESH_MAX_RETRIES = 2;

/** Wait before the first retry; multiplied by the backoff for each next one */
export const DEFAULT_REFRESH_RETRY_DELAY_MS = 400;

export const DEFAULT_REFRESH_RETRY_BACKOFF_MULTIPLIER = 3;

/** After a refresh token exhausts its retries, fail fast for this long */
export const DEFAULT_REFRESH_COOLDOWN_MS = 20_000;

export const SESSION_EXPIRED_MESSAGE = "Session expired";
