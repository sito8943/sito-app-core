import { QueryClient } from "@tanstack/react-query";
import type { QueryClientConfig } from "@tanstack/react-query";
import { createQueryClientConfig } from "../../query";

/**
 * QueryClient with the shared defaults (staleTime 30 s, retry 1, no refetch on focus).
 * @param overrides - merged over the defaults
 */
export const createQueryClient = (overrides?: QueryClientConfig): QueryClient =>
  new QueryClient(createQueryClientConfig(overrides as never) as QueryClientConfig);
