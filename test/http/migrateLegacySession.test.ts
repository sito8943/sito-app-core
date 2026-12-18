import { describe, expect, it } from "vitest";

import { SessionManager, migrateLegacySession } from "../../src/http";
import { createMemoryStorage, makeJwt } from "../helpers";

const KEYS = {
  accessToken: "user",
  remember: "remember",
  refreshToken: "refreshToken",
  expiresAt: "accessTokenExpiresAt",
};

const setup = () => {
  const persistentStorage = createMemoryStorage();
  const volatileStorage = createMemoryStorage();
  const legacy = createMemoryStorage();
  const session = new SessionManager({ storageKey: "s", persistentStorage, volatileStorage });
  return { session, persistentStorage, volatileStorage, legacy };
};

describe("migrateLegacySession", () => {
  it("moves the legacy keys into the session and removes them", () => {
    const { session, legacy, persistentStorage } = setup();
    const jwt = makeJwt(2_000_000_000);
    legacy.setItem("user", jwt);
    legacy.setItem("remember", "true");
    legacy.setItem("refreshToken", "r1");
    legacy.setItem("accessTokenExpiresAt", "2030-01-01T00:00:00Z");

    expect(migrateLegacySession(session, { keys: KEYS, storage: legacy })).toBe(true);

    expect(session.getTokens()).toEqual({
      accessToken: jwt,
      refreshToken: "r1",
      accessTokenExpiresAt: 2_000_000_000_000,
      remember: true,
    });
    expect(persistentStorage.data.has("s")).toBe(true);
    expect(legacy.data.size).toBe(0);
  });

  it("falls back to the ISO expiry when the token is not a JWT", () => {
    const { session, legacy } = setup();
    legacy.setItem("user", "opaque");
    legacy.setItem("accessTokenExpiresAt", "2030-01-01T00:00:00Z");
    migrateLegacySession(session, { keys: KEYS, storage: legacy });
    expect(session.getTokens()).toMatchObject({
      refreshToken: null,
      accessTokenExpiresAt: Date.parse("2030-01-01T00:00:00Z"),
    });
  });

  it("keeps remember:false sessions persistent by default", () => {
    const { session, legacy, persistentStorage, volatileStorage } = setup();
    legacy.setItem("user", "t");
    legacy.setItem("remember", "false");
    migrateLegacySession(session, { keys: KEYS, storage: legacy });
    expect(session.getTokens()?.remember).toBe(true);
    expect(persistentStorage.data.has("s")).toBe(true);
    expect(volatileStorage.data.has("s")).toBe(false);
  });

  it("honorRemember sends remember:false sessions to the volatile storage", () => {
    const { session, legacy, volatileStorage } = setup();
    legacy.setItem("user", "t");
    legacy.setItem("remember", "false");
    migrateLegacySession(session, { keys: KEYS, storage: legacy, honorRemember: true });
    expect(session.getTokens()?.remember).toBe(false);
    expect(volatileStorage.data.has("s")).toBe(true);
  });

  it("supports custom key names", () => {
    const { session, legacy } = setup();
    legacy.setItem("wallet_user", "t");
    legacy.setItem("wallet_refresh", "r");
    migrateLegacySession(session, {
      keys: { accessToken: "wallet_user", refreshToken: "wallet_refresh" },
      storage: legacy,
    });
    expect(session.getTokens()).toMatchObject({ accessToken: "t", refreshToken: "r" });
    expect(legacy.data.size).toBe(0);
  });

  it("is idempotent and never overwrites an existing session", () => {
    const { session, legacy } = setup();
    legacy.setItem("user", "legacy");
    expect(migrateLegacySession(session, { keys: KEYS, storage: legacy })).toBe(true);
    expect(migrateLegacySession(session, { keys: KEYS, storage: legacy })).toBe(false);

    const other = setup();
    other.session.start({
      accessToken: "new",
      refreshToken: null,
      accessTokenExpiresAt: null,
      remember: true,
    });
    other.legacy.setItem("user", "legacy");
    expect(migrateLegacySession(other.session, { keys: KEYS, storage: other.legacy })).toBe(false);
    expect(other.session.getTokens()?.accessToken).toBe("new");
    expect(other.legacy.getItem("user")).toBe("legacy");
  });

  it("does nothing without a legacy access token", () => {
    const { session, legacy } = setup();
    legacy.setItem("refreshToken", "r");
    expect(migrateLegacySession(session, { keys: KEYS, storage: legacy })).toBe(false);
    expect(session.hasSession()).toBe(false);
  });
});
