import { describe, expect, it, vi } from "vitest";

import { HttpError, SessionManager } from "../../src/http";
import type { SessionTokens } from "../../src/http";
import { createMemoryStorage } from "../helpers";

const NOW = 1_000_000;
const clock = { now: NOW };

const setup = (tokens?: Partial<SessionTokens>) => {
  clock.now = NOW;
  const persistentStorage = createMemoryStorage();
  const volatileStorage = createMemoryStorage();
  const refresher = vi.fn();
  const session = new SessionManager({
    storageKey: "test_session",
    persistentStorage,
    volatileStorage,
    refresher,
    refreshRetryDelayMs: 0,
    now: () => clock.now,
  });
  if (tokens)
    session.start({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      accessTokenExpiresAt: NOW + 15 * 60_000,
      remember: true,
      ...tokens,
    });
  return { session, refresher, persistentStorage, volatileStorage };
};

describe("SessionManager", () => {
  it("stores remembered sessions in persistent storage only", () => {
    const { session, persistentStorage, volatileStorage } = setup({
      remember: true,
    });
    expect(persistentStorage.data.size).toBe(1);
    expect(volatileStorage.data.size).toBe(0);
    expect(session.getTokens()?.accessToken).toBe("access-1");
  });

  it("stores non-remembered sessions in volatile storage only", () => {
    const { persistentStorage, volatileStorage } = setup({ remember: false });
    expect(persistentStorage.data.size).toBe(0);
    expect(volatileStorage.data.size).toBe(1);
  });

  it("returns the stored token while it is fresh", async () => {
    const { session, refresher } = setup({});
    await expect(session.getAccessToken()).resolves.toBe("access-1");
    expect(refresher).not.toHaveBeenCalled();
  });

  it("refreshes proactively shortly before expiry and keeps remember", async () => {
    const { session, refresher } = setup({
      accessTokenExpiresAt: NOW + 30_000,
    });
    refresher.mockResolvedValue({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      accessTokenExpiresAt: NOW + 15 * 60_000,
    });

    await expect(session.getAccessToken()).resolves.toBe("access-2");
    expect(refresher).toHaveBeenCalledWith("refresh-1");
    expect(session.getTokens()).toMatchObject({
      refreshToken: "refresh-2",
      remember: true,
    });
  });

  it("shares one refresh between concurrent callers", async () => {
    const { session, refresher } = setup({});
    let resolve: (value: unknown) => void = () => {};
    refresher.mockReturnValue(new Promise((r) => (resolve = r)));

    const calls = [session.refresh(), session.refresh(), session.refresh()];
    resolve({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      accessTokenExpiresAt: null,
    });

    await expect(Promise.all(calls)).resolves.toEqual(["access-2", "access-2", "access-2"]);
    expect(refresher).toHaveBeenCalledTimes(1);
  });

  it("clears the session and notifies when the refresh token is rejected", async () => {
    const { session, refresher } = setup({});
    const listener = vi.fn();
    session.subscribe(listener);
    refresher.mockRejectedValue(new HttpError(400, "Invalid refresh token"));

    await expect(session.refresh()).rejects.toMatchObject({ status: 400 });
    expect(session.getTokens()).toBeNull();
    expect(listener).toHaveBeenLastCalledWith(null);
  });

  it("keeps the session when the refresh fails for network reasons", async () => {
    const { session, refresher } = setup({});
    refresher.mockRejectedValue(new HttpError(0, "Failed to fetch"));

    await expect(session.refresh()).rejects.toMatchObject({ status: 0 });
    expect(session.getTokens()?.refreshToken).toBe("refresh-1");
  });

  it("adopts tokens rotated by another tab instead of signing out", async () => {
    const { session, refresher } = setup({});
    refresher.mockImplementation(async () => {
      // Another tab rotated the token while this request was in flight
      session.start({
        accessToken: "access-tab",
        refreshToken: "refresh-tab",
        accessTokenExpiresAt: null,
        remember: true,
      });
      throw new HttpError(400, "Invalid refresh token");
    });

    await expect(session.refresh()).resolves.toBe("access-tab");
    expect(session.getTokens()?.refreshToken).toBe("refresh-tab");
  });

  it("clears an expired session that has no refresh token", async () => {
    const { session } = setup({
      refreshToken: null,
      accessTokenExpiresAt: NOW - 1,
    });
    await expect(session.getAccessToken()).resolves.toBeNull();
    expect(session.hasSession()).toBe(false);
  });

  it("uses a token without refresh token until it expires", async () => {
    const { session } = setup({
      refreshToken: null,
      accessTokenExpiresAt: NOW + 10_000,
    });
    await expect(session.getAccessToken()).resolves.toBe("access-1");
  });

  it("stores tokens under the configured storage key", () => {
    const persistentStorage = createMemoryStorage();
    const session = new SessionManager({
      storageKey: "my_app_session",
      persistentStorage,
      volatileStorage: createMemoryStorage(),
    });
    session.start({
      accessToken: "a",
      refreshToken: "r",
      accessTokenExpiresAt: null,
      remember: true,
    });
    expect([...persistentStorage.data.keys()]).toEqual(["my_app_session"]);
  });

  it("keeps sessions of different storage keys apart", () => {
    const persistentStorage = createMemoryStorage();
    const volatileStorage = createMemoryStorage();
    const make = (storageKey: string) =>
      new SessionManager({ storageKey, persistentStorage, volatileStorage });
    make("app_a").start({
      accessToken: "a",
      refreshToken: null,
      accessTokenExpiresAt: null,
      remember: true,
    });
    expect(make("app_b").hasSession()).toBe(false);
    expect(make("app_a").hasSession()).toBe(true);
  });
  describe("refresh robustness", () => {
    const tokens = (refreshToken: string) => ({
      accessToken: "access-2",
      refreshToken,
      accessTokenExpiresAt: null,
    });

    it("retries transient failures and succeeds", async () => {
      const { session, refresher } = setup({});
      refresher
        .mockRejectedValueOnce(new HttpError(503, "down"))
        .mockRejectedValueOnce(new HttpError(0, "Failed to fetch"))
        .mockResolvedValue(tokens("refresh-2"));

      await expect(session.refresh()).resolves.toBe("access-2");
      expect(refresher).toHaveBeenCalledTimes(3);
      expect(refresher).toHaveBeenCalledWith("refresh-1");
    });

    it("gives up after 2 retries and keeps the session", async () => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(502, "bad gateway"));

      await expect(session.refresh()).rejects.toMatchObject({ status: 502 });
      expect(refresher).toHaveBeenCalledTimes(3);
      expect(session.getTokens()?.refreshToken).toBe("refresh-1");
    });

    it("honours a custom retry count", async () => {
      const { refresher } = setup({});
      const session = new SessionManager({
        storageKey: "k",
        persistentStorage: createMemoryStorage(),
        volatileStorage: createMemoryStorage(),
        refresher,
        refreshMaxRetries: 0,
      });
      session.start({
        accessToken: "a",
        refreshToken: "r",
        accessTokenExpiresAt: null,
        remember: true,
      });
      refresher.mockRejectedValue(new HttpError(500, "x"));
      await expect(session.refresh()).rejects.toMatchObject({ status: 500 });
      expect(refresher).toHaveBeenCalledTimes(1);
    });

    it("waits with exponential backoff between retries", async () => {
      vi.useFakeTimers();
      try {
        const refresher = vi.fn().mockRejectedValue(new HttpError(500, "x"));
        const session = new SessionManager({
          storageKey: "k",
          persistentStorage: createMemoryStorage(),
          volatileStorage: createMemoryStorage(),
          refresher,
        });
        session.start({
          accessToken: "a",
          refreshToken: "r",
          accessTokenExpiresAt: null,
          remember: true,
        });
        const result = session.refresh().catch((e: unknown) => e);
        await vi.advanceTimersByTimeAsync(399);
        expect(refresher).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(refresher).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(1199);
        expect(refresher).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(1);
        expect(refresher).toHaveBeenCalledTimes(3);
        await result;
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([401, 403])("signs out without retrying on a definitive %i", async (status) => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(status, "no"));

      await expect(session.refresh()).rejects.toMatchObject({ status });
      expect(refresher).toHaveBeenCalledTimes(1);
      expect(session.hasSession()).toBe(false);
    });

    it("does not retry non-transient client errors", async () => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(404, "nope"));
      await expect(session.refresh()).rejects.toMatchObject({ status: 404 });
      expect(refresher).toHaveBeenCalledTimes(1);
      expect(session.hasSession()).toBe(true);
    });

    it("fails fast during the cooldown of the same refresh token", async () => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(500, "down"));
      await expect(session.refresh()).rejects.toMatchObject({ status: 500 });
      expect(refresher).toHaveBeenCalledTimes(3);

      clock.now = NOW + 19_999;
      await expect(session.refresh()).rejects.toMatchObject({ status: 500 });
      expect(refresher).toHaveBeenCalledTimes(3);

      clock.now = NOW + 20_000;
      refresher.mockResolvedValue(tokens("refresh-2"));
      await expect(session.refresh()).resolves.toBe("access-2");
    });

    it("ignores the cooldown once the refresh token changed", async () => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(500, "down"));
      await expect(session.refresh()).rejects.toMatchObject({ status: 500 });

      session.start({
        accessToken: "access-9",
        refreshToken: "refresh-9",
        accessTokenExpiresAt: null,
        remember: true,
      });
      refresher.mockResolvedValue(tokens("refresh-10"));
      await expect(session.refresh()).resolves.toBe("access-2");
      expect(refresher).toHaveBeenLastCalledWith("refresh-9");
    });

    it("disables the cooldown with refreshCooldownMs: 0", async () => {
      const { refresher } = setup({});
      const session = new SessionManager({
        storageKey: "k",
        persistentStorage: createMemoryStorage(),
        volatileStorage: createMemoryStorage(),
        refresher,
        refreshMaxRetries: 0,
        refreshCooldownMs: 0,
      });
      session.start({
        accessToken: "a",
        refreshToken: "r",
        accessTokenExpiresAt: null,
        remember: true,
      });
      refresher.mockRejectedValue(new HttpError(500, "x"));
      await expect(session.refresh()).rejects.toBeDefined();
      await expect(session.refresh()).rejects.toBeDefined();
      expect(refresher).toHaveBeenCalledTimes(2);
    });

    it("keeps refresh single-flight across retries", async () => {
      const { session, refresher } = setup({});
      refresher
        .mockRejectedValueOnce(new HttpError(503, "down"))
        .mockResolvedValue(tokens("refresh-2"));
      await Promise.all([session.refresh(), session.refresh(), session.refresh()]);
      expect(refresher).toHaveBeenCalledTimes(2);
    });

    it("never puts token values in the errors it raises", async () => {
      const { session, refresher } = setup({});
      refresher.mockRejectedValue(new HttpError(500, "down"));
      const error = (await session.refresh().catch((e: unknown) => e)) as Error;
      expect(`${error.message} ${JSON.stringify(error)}`).not.toContain("refresh-1");
    });
  });
});
