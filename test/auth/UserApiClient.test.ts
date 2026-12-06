import { describe, expect, it, vi } from "vitest";
import { HttpClient, SessionManager, UserApiClient } from "../../src";
import { createMemoryStorage, jsonResponse, makeJwt } from "../helpers";

const dto = {
  id: 3,
  username: "sito",
  email: "sito@test.dev",
  admin: false,
  emailConfirmed: true,
  token: makeJwt(2_000_000_000),
  refreshToken: "refresh",
};

const setup = (endpoints?: ConstructorParameters<typeof UserApiClient>[2]) => {
  const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(200, dto));
  const session = new SessionManager({
    storageKey: "test_session",
    persistentStorage: createMemoryStorage(),
    volatileStorage: createMemoryStorage(),
  });
  const http = new HttpClient({ baseUrl: "https://auth.test", session, fetchFn });
  return { client: new UserApiClient(http, session, endpoints), fetchFn, session };
};

describe("UserApiClient", () => {
  it("signs in on the default path and starts the session", async () => {
    const { client, fetchFn, session } = setup();
    const user = await client.signIn("sito@test.dev", "secret", true);
    expect(user).toEqual({
      id: 3,
      username: "sito",
      email: "sito@test.dev",
      admin: false,
      emailConfirmed: true,
    });
    expect(String(fetchFn.mock.calls[0][0])).toBe("https://auth.test/auth/sign-in");
    expect(session.hasSession()).toBe(true);
    expect(client.hasSession()).toBe(true);
  });

  it("uses overridden endpoints", async () => {
    const { client, fetchFn } = setup({ SignIn: "/v2/login" });
    await client.signIn("a@b.c", "x", false);
    expect(String(fetchFn.mock.calls[0][0])).toBe("https://auth.test/v2/login");
  });

  it("sign-out clears the session even when the request fails", async () => {
    const { client, fetchFn, session } = setup();
    await client.signIn("a@b.c", "x", true);
    fetchFn.mockRejectedValueOnce(new Error("offline"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(client.signOut()).resolves.toBeUndefined();
    expect(session.hasSession()).toBe(false);
  });
});
