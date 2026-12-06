import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { createTracker, noopTracker } from "@sito/feature-usage";
import type { Tracker } from "@sito/feature-usage";
import { FeatureUsageProvider, useTrack } from "@sito/feature-usage/react";

export interface UsageConfig<F extends string> {
  app: string;
  key: string;
  /** Empty or missing: no-op tracker */
  endpoint?: string;
  features: readonly F[];
}

export interface ConsentGatedUsageProviderProps<F extends string> {
  children: ReactNode;
  /** Consent: tracking is off (no-op tracker) while false */
  allowed: boolean;
  config: UsageConfig<F>;
}

/**
 * Anonymous feature usage behind a consent gate: a real tracker only when `allowed`, otherwise a
 * no-op one. Wallet puts its router-bound `<PageUsageTracker/>` inside `children`.
 */
export const ConsentGatedUsageProvider = <F extends string>({
  children,
  allowed,
  config,
}: ConsentGatedUsageProviderProps<F>) => {
  const { app, key, endpoint, features } = config;

  const tracker = useMemo<Tracker<F>>(
    () => (allowed ? createTracker({ app, key, endpoint, features }) : noopTracker<F>()),
    [allowed, app, key, endpoint, features]
  );

  // Stop the tracker it replaces; on withdrawal, also forget what it kept.
  // Not done in an effect cleanup: StrictMode's extra run would stop the
  // live tracker.
  const previous = useRef<Tracker<F> | null>(null);
  useEffect(() => {
    const replaced = previous.current;
    previous.current = tracker;
    if (!replaced || replaced === tracker) return;
    replaced.stop();
    if (!allowed) replaced.clear();
  }, [tracker, allowed]);

  return <FeatureUsageProvider tracker={tracker}>{children}</FeatureUsageProvider>;
};

/** `const useTrackFeature = createUseTrackFeature<AppFeature>(); ... track("page.home")` */
export const createUseTrackFeature =
  <F extends string>() =>
  () =>
    useTrack<F>();
