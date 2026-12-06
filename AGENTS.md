# `@sito/app-core` — Agent Instructions

- Start with `git status --short` and ask before touching existing changes.
- Headless only: no UI, no CSS, no `react-router`, no `@sito/ui`, no `import.meta.env`. Storage keys,
  base URLs, endpoint paths, default modes and namespaces are options (config), never constants.
- `src/index.ts` is React-free; React bindings live under `src/react` (`@sito/app-core/react`).
- `react`, `@tanstack/react-query` and `@sito/feature-usage` are optional peers: never import them
  from the core entry. i18next stays out of the package (the app passes the instance).
- `SessionManager` requires `storageKey` (no default, so two apps on one origin never share a session).
- Source of truth for ported code: `apps/habbit-tracker`; see `../PLAN-app-core.md`.
- Release per `sito-release`: branch `release/X`, semantic commits, `CHANGELOG.md` with hashes,
  `chore(release): X` last. `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm format:check` and
  `pnpm build` must pass.
