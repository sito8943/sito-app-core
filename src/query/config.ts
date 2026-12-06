/** Subset of TanStack's `QueryClientConfig` this module touches (kept structural: no tanstack import) */
export interface QueryClientConfigLike {
  defaultOptions?: {
    queries?: Record<string, unknown>;
    mutations?: Record<string, unknown>;
  };
  [key: string]: unknown;
}

/** Shared defaults: 30 s fresh, one retry, no refetch on window focus */
export const DEFAULT_QUERY_CONFIG = {
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: 1 },
  },
} as const satisfies QueryClientConfigLike;

/**
 * @param overrides - config merged over the defaults (queries and mutations options merge key by key)
 * @returns config to pass to `new QueryClient(...)`
 */
export const createQueryClientConfig = <T extends QueryClientConfigLike = QueryClientConfigLike>(
  overrides?: T
): QueryClientConfigLike & T =>
  ({
    ...DEFAULT_QUERY_CONFIG,
    ...overrides,
    defaultOptions: {
      ...overrides?.defaultOptions,
      queries: {
        ...DEFAULT_QUERY_CONFIG.defaultOptions.queries,
        ...overrides?.defaultOptions?.queries,
      },
      mutations: {
        ...DEFAULT_QUERY_CONFIG.defaultOptions.mutations,
        ...overrides?.defaultOptions?.mutations,
      },
    },
  }) as unknown as QueryClientConfigLike & T;
