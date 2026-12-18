# Changelog

## 0.1.0-alpha.3 - 2026-12-18

### Features

- http: `HttpError.requestId`, read from the `X-Request-Id` response header on every failed response ([f04f37c])
- http: `HttpClient` `credentials` option (client-wide, overridable per request) ([3c26e4a])
- http: `SessionManager` retries transient refresh failures with backoff (`refreshMaxRetries`, `refreshRetryDelayMs`, `refreshRetryBackoffMultiplier`), adds a per-refresh-token failure cooldown (`refreshCooldownMs`), and treats 403 as a definitive rejection ([92c0e31])
- http: `migrateLegacySession` moves a `@sito/dashboard-app` localStorage session into a `SessionManager` ([29a82d4])
- auth: `UserApiClient.register` (alias `signUp`), `resendConfirmEmail` and `confirmEmail`; new `SignUp`, `ResendConfirmEmail`, `ConfirmEmail` endpoints in `DEFAULT_AUTH_ENDPOINTS` ([2c08dab])

## 0.1.0-alpha.2 - 2026-12-06

### Features

- usage: **breaking** `ConsentGatedUsageProvider` and `createUseTrackFeature` moved from `@sito/app-core/react` to the new `@sito/app-core/usage` sub-path, so `./react` no longer imports the optional `@sito/feature-usage` peer ([b3f7d08])

### Fixes

- i18n: `createI18n` options accept `readonly` arrays (`as const` tuples) ([719ec0d])

## 0.1.0-alpha.1 - 2026-12-06

First alpha. Code ported from `apps/habbit-tracker` (base) with `apps/notes` differences reconciled.

### Features

- http: `HttpError`, `SessionManager` (`storageKey` required), `HttpClient` (retry once after 401) ([87c56e9])
- auth: `UserApiClient` with overridable endpoints, `AuthUser`/`AuthDto` models ([bc85a91])
- query: `DEFAULT_QUERY_CONFIG`, `createQueryClientConfig`, `createQueryClient` in `./react` ([b34587b])
- theme: `ThemeMode`, `resolveTheme`, `applyTheme` (`data-theme` or `dark` class), `ThemeProvider`, `useTheme` ([4083733])
- i18n: `createI18n` factory (instance passed in) ([9865387])
- react: `AccountProvider`/`useAccount` (guest mode optional), `ConsentGatedUsageProvider`, `createUseTrackFeature` ([1e911a1])

### Chores

- scaffold: pnpm, rollup (ESM + CJS), vitest, eslint, prettier, CI ([3f0d843])

### Docs

- README with per-module usage ([f65809e])

[87c56e9]: https://github.com/sito8943/sito-app-core/commit/87c56e9
[bc85a91]: https://github.com/sito8943/sito-app-core/commit/bc85a91
[b34587b]: https://github.com/sito8943/sito-app-core/commit/b34587b
[4083733]: https://github.com/sito8943/sito-app-core/commit/4083733
[9865387]: https://github.com/sito8943/sito-app-core/commit/9865387
[1e911a1]: https://github.com/sito8943/sito-app-core/commit/1e911a1
[3f0d843]: https://github.com/sito8943/sito-app-core/commit/3f0d843
[f65809e]: https://github.com/sito8943/sito-app-core/commit/f65809e

[b3f7d08]: https://github.com/sito8943/sito-app-core/commit/b3f7d08
[719ec0d]: https://github.com/sito8943/sito-app-core/commit/719ec0d
[f04f37c]: https://github.com/sito8943/sito-app-core/commit/f04f37c
[3c26e4a]: https://github.com/sito8943/sito-app-core/commit/3c26e4a
[92c0e31]: https://github.com/sito8943/sito-app-core/commit/92c0e31
[29a82d4]: https://github.com/sito8943/sito-app-core/commit/29a82d4
[2c08dab]: https://github.com/sito8943/sito-app-core/commit/2c08dab
