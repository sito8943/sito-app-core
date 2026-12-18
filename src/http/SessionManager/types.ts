export interface SessionTokens {
  accessToken: string;
  /** Present only when the user chose "remember me" (or after a refresh) */
  refreshToken: string | null;
  /** Epoch milliseconds when the access token expires; null when unknown */
  accessTokenExpiresAt: number | null;
  /** Keep the session after the browser closes */
  remember: boolean;
}

/** Tokens returned by the identity server; `remember` is kept from the session */
export type RefreshedTokens = Omit<SessionTokens, "remember">;

/** Exchanges a refresh token for new tokens. Refresh tokens rotate. */
export type SessionRefresher = (refreshToken: string) => Promise<RefreshedTokens>;

/** Called with the new tokens, or null when the session is cleared */
export type SessionListener = (tokens: SessionTokens | null) => void;

export type SessionStorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface SessionManagerOptions {
  /** Can also be set later with `setRefresher` */
  refresher?: SessionRefresher;
  /** Required: a shared default would make two apps on one origin share a session */
  storageKey: string;
  /** Used when `remember` is true (default: localStorage) */
  persistentStorage?: SessionStorageLike;
  /** Used when `remember` is false (default: sessionStorage) */
  volatileStorage?: SessionStorageLike;
  /** Refresh this long before the access token expires */
  refreshMarginMs?: number;
  /** Retries after a transient refresh failure (default: 2) */
  refreshMaxRetries?: number;
  /** Wait before the first retry, in ms; 0 retries at once (default: 400) */
  refreshRetryDelayMs?: number;
  /** Each next retry waits this many times longer (default: 3) */
  refreshRetryBackoffMultiplier?: number;
  /**
   * After a refresh token exhausts its retries, further refreshes with that
   * same token fail fast with the last error for this long, in ms; 0 disables
   * (default: 20000)
   */
  refreshCooldownMs?: number;
  /** Clock, injectable for tests */
  now?: () => number;
}

/** localStorage key names of a legacy `@sito/dashboard-app` session */
export interface LegacySessionKeys {
  /** Raw access token (dashboard-app default: "user") */
  accessToken: string;
  /** "true" / "false" (default: "remember") */
  remember?: string;
  /** Raw refresh token (default: "refreshToken") */
  refreshToken?: string;
  /** ISO date string (default: "accessTokenExpiresAt") */
  expiresAt?: string;
}

export interface LegacySessionOptions {
  keys: LegacySessionKeys;
  /** Where the legacy keys live (default: localStorage) */
  storage?: SessionStorageLike;
  /**
   * Respect a legacy `remember` of "false" by migrating into the volatile
   * storage. Default false: the legacy app stored every session in
   * localStorage, so the migrated session is persistent and users stay signed in.
   */
  honorRemember?: boolean;
}
