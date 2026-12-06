import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createQueryClientConfig, DEFAULT_QUERY_CONFIG } from "../src";
import { createQueryClient } from "../src/react";

describe("createQueryClientConfig", () => {
  it("returns the shared defaults", () => {
    expect(createQueryClientConfig().defaultOptions).toEqual(DEFAULT_QUERY_CONFIG.defaultOptions);
    expect(DEFAULT_QUERY_CONFIG.defaultOptions.queries).toEqual({
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    });
  });

  it("merges overrides key by key", () => {
    const config = createQueryClientConfig({ defaultOptions: { queries: { staleTime: 0 } } });
    expect(config.defaultOptions?.queries).toEqual({
      staleTime: 0,
      retry: 1,
      refetchOnWindowFocus: false,
    });
    expect(config.defaultOptions?.mutations).toEqual({ retry: 1 });
  });
});

describe("createQueryClient", () => {
  it("builds a QueryClient with the defaults", () => {
    const client = createQueryClient();
    expect(client).toBeInstanceOf(QueryClient);
    expect(client.getDefaultOptions().queries).toMatchObject({ staleTime: 30_000, retry: 1 });
    expect(client.getDefaultOptions().mutations).toMatchObject({ retry: 1 });
  });

  it("accepts overrides", () => {
    const client = createQueryClient({ defaultOptions: { queries: { retry: 3 } } });
    expect(client.getDefaultOptions().queries).toMatchObject({ staleTime: 30_000, retry: 3 });
  });
});
