# `@sito/app-core`

> **Alpha.** API may change between `0.1.0-alpha.*` versions. Not published yet.

Headless plumbing shared by the Sito apps: HTTP client with session refresh, sito-auth client,
TanStack Query defaults, theme, i18n and consent-gated feature usage. No UI, no CSS, no router.
Every storage key, base URL and endpoint path is an option.

```ts
import { HttpClient, SessionManager /* … */ } from "@sito/app-core"; // headless
import { ThemeProvider, AccountProvider /* … */ } from "@sito/app-core/react"; // React bindings
import { ConsentGatedUsageProvider, createUseTrackFeature } from "@sito/app-core/usage"; // needs @sito/feature-usage
```

Peers (all optional): `react ^19` and `@tanstack/react-query >=5 <6` (only `./react`),
`@sito/feature-usage ^0.1.0-alpha` (only `./usage`). i18next is passed in by the app.

## http

```ts
const session = new SessionManager({ storageKey: "my_app_session" }); // storageKey is required
const authHttp = new HttpClient({ baseUrl: "https://auth.example.com", session });
const api = new HttpClient({ baseUrl: "https://api.example.com", session });

const habits = await api.get<Habit[]>("/habits"); // Bearer token; refreshed and retried once after a 401
await api.post("/public", body, { auth: false });
```

`HttpError` has `status`, `body` and `requestId` (the response's `X-Request-Id`, when sent);
`isHttpError(e, 401, 403)` narrows. Status `0` means the request
never reached the server. `AbortError` passes through.

Cookie sessions: `new HttpClient({ baseUrl, credentials: "include" })` (or `credentials` per request).

**Refresh robustness.** `SessionManager` keeps refresh single-flight and, on transient failures
(status 0, 408, 425, 429, 500, 502, 503, 504), retries up to `refreshMaxRetries` (2) waiting
`refreshRetryDelayMs` (400) × `refreshRetryBackoffMultiplier` (3) each time. A refresh token that
exhausts its retries fails fast with the last error for `refreshCooldownMs` (20000; 0 disables); the
cooldown is held in memory per refresh token, so a rotated token is never blocked. 400/401/403 are
definitive: no retry, the session is cleared (unless another tab already rotated the token).

**Migrating a `@sito/dashboard-app` session** (loose localStorage keys) before first use:

```ts
migrateLegacySession(session, {
  keys: {
    accessToken: "user",
    remember: "remember",
    refreshToken: "refreshToken",
    expiresAt: "accessTokenExpiresAt",
  },
  // storage: localStorage, honorRemember: false
});
```

Idempotent; skipped when a session exists. The legacy app kept every session in localStorage, so the
migrated session is persistent (`remember: true`) and nobody is signed out; `honorRemember: true`
puts `remember: "false"` sessions in the volatile storage instead. Legacy keys are removed.

## auth

```ts
const user = new UserApiClient(authHttp, session /*, { SignIn: "/v2/login" } */);
session.setRefresher((refreshToken) => user.refresh(refreshToken));
await user.signIn(email, password, rememberMe); // starts the session, returns AuthUser
```

Methods: `signIn`, `register` (alias `signUp`), `resendConfirmEmail`, `confirmEmail`, `refresh`,
`getSession`, `signOut`, `forgotPassword`, `resetPassword`, `changePassword`, `hasSession`, `onSessionChange`. Default paths: `DEFAULT_AUTH_ENDPOINTS`.

## query

```ts
import { createQueryClient } from "@tanstack/..."; // no: from "@sito/app-core/react"
export const queryClient = createQueryClient(); // staleTime 30 s, retry 1, no refetch on focus
createQueryClient({ defaultOptions: { queries: { staleTime: 0 } } }); // overrides merge key by key
```

The headless `createQueryClientConfig(overrides)` returns the merged config for `new QueryClient(...)`.

## theme

```tsx
<ThemeProvider storageKey="theme" defaultMode="dark" attribute="class">
  …
</ThemeProvider>;
const { mode, resolved, setMode, toggle } = useTheme();
```

`attribute`: `"data-theme"` (default, sets `data-theme="dark"`) or `"class"` (toggles `dark` on `<html>`).
Headless helpers: `ThemeMode`, `resolveTheme`, `readStoredMode`, `writeStoredMode`, `applyTheme`.

## i18n

```ts
import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

export default createI18n({
  i18n,
  use: [LanguageDetector, initReactI18next],
  resources,
  namespaces,
  defaultNS: "common",
  fallbackLng: "en",
  supportedLngs: ["en", "es"],
  detection: { storageKey: "my_lang" }, // optional
});
```

Defaults: `load: "languageOnly"`, `escapeValue: false`, `<html lang>` kept in sync.

## account

```tsx
<AccountProvider
  client={user}
  userStorageKey="my_app_user"
  guest={{ enabled: false, storageKey: "my_app_guest" }}
  onSignOut={() => queryClient.clear()}
  onSignIn={() => queryClient.clear()}
>
  …
</AccountProvider>;
const {
  account,
  isAuthenticated,
  isGuest,
  hasAccess,
  isLoading,
  signIn,
  continueAsGuest,
  signOut,
} = useAccount();
```

Restores the stored session on mount, clears the account when the session ends anywhere, keeps the
stored account when offline.

## feature usage

Import from `@sito/app-core/usage` (not `./react`, which never loads `@sito/feature-usage`).

```tsx
<ConsentGatedUsageProvider
  allowed={analytics === true}
  config={{ app, key, endpoint, features: FEATURES }}
>
  <PageUsageTracker />
  <App />
</ConsentGatedUsageProvider>;
export const useTrackFeature = createUseTrackFeature<AppFeature>();
```

## Scripts

`pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`.
