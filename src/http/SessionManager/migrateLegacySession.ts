import type { SessionManager } from "./SessionManager";
import { getJwtExpiry } from "./utils";
import type { LegacySessionOptions } from "./types";

/**
 * One-time move of a `@sito/dashboard-app` session (loose keys in
 * localStorage) into a SessionManager, so users stay signed in after an app
 * switches to `@sito/app-core`.
 *
 * Legacy formats: access token and refresh token are raw strings, the expiry
 * is an ISO date string (the JWT `exp` wins when readable), `remember` is
 * "true" or "false".
 *
 * `remember`: the legacy app kept every session in localStorage whatever the
 * flag said, so by default the migrated session is persistent (`remember:
 * true`) and nobody is signed out by the switch. Pass `honorRemember: true`
 * to put a session saved with "false" into the volatile storage instead.
 *
 * Idempotent: does nothing when the SessionManager already has a session
 * (legacy keys are then left alone) or when there is no legacy access token.
 * Never throws and never logs token values.
 *
 * @param session - target SessionManager
 * @param options - legacy key names and storage
 * @returns whether a session was migrated
 */
export const migrateLegacySession = (
  session: Pick<SessionManager, "hasSession" | "start">,
  options: LegacySessionOptions
): boolean => {
  const { keys, honorRemember = false } = options;
  const storage = options.storage ?? window.localStorage;
  if (session.hasSession()) return false;

  const read = (key: string | undefined): string | null => {
    if (!key) return null;
    const value = storage.getItem(key);
    return value ? value : null;
  };

  const accessToken = read(keys.accessToken);
  if (!accessToken) return false;

  const refreshToken = read(keys.refreshToken);
  const expiresAtRaw = read(keys.expiresAt);
  const parsedExpiry = expiresAtRaw ? Date.parse(expiresAtRaw) : Number.NaN;
  const legacyRemember = read(keys.remember) === "true";

  session.start({
    accessToken,
    refreshToken,
    accessTokenExpiresAt:
      getJwtExpiry(accessToken) ?? (Number.isNaN(parsedExpiry) ? null : parsedExpiry),
    remember: honorRemember ? legacyRemember : true,
  });

  [keys.accessToken, keys.remember, keys.refreshToken, keys.expiresAt].forEach((key) => {
    if (key) storage.removeItem(key);
  });
  return true;
};
