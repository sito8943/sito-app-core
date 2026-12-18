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
  describe("sign-up and email confirmation", () => {
    const signUpBody = {
      email: "sito@test.dev",
      password: "secret",
      rPassword: "secret",
      username: "sito",
    };
    const bodyOf = (fetchFn: ReturnType<typeof vi.fn<typeof fetch>>) =>
      JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body)) as unknown;

    it("registers on the default path without storing a session", async () => {
      const { client, fetchFn, session } = setup();
      const result = await client.register(signUpBody);
      expect(String(fetchFn.mock.calls[0][0])).toBe("https://auth.test/auth/sign-up");
      expect(bodyOf(fetchFn)).toEqual(signUpBody);
      expect(result.email).toBe("sito@test.dev");
      expect(session.hasSession()).toBe(false);
    });

    it("starts the session when rememberMe is given; signUp is an alias", async () => {
      const { client, session } = setup();
      await client.signUp(signUpBody, { rememberMe: false });
      expect(session.getTokens()).toMatchObject({ accessToken: dto.token, remember: false });
    });

    it("resends the confirmation email", async () => {
      const { client, fetchFn } = setup();
      fetchFn.mockResolvedValue(jsonResponse(202, { accepted: true }));
      await client.resendConfirmEmail({ email: "a@b.c", redirectTo: "https://app/confirm" });
      expect(String(fetchFn.mock.calls[0][0])).toBe("https://auth.test/auth/email/confirm/resend");
      expect(bodyOf(fetchFn)).toEqual({ email: "a@b.c", redirectTo: "https://app/confirm" });
    });

    it("confirms the email", async () => {
      const { client, fetchFn } = setup();
      fetchFn.mockResolvedValue(jsonResponse(204));
      await client.confirmEmail({ tokenHash: "h", type: "signup" });
      expect(String(fetchFn.mock.calls[0][0])).toBe("https://auth.test/auth/email/confirm");
      expect(bodyOf(fetchFn)).toEqual({ tokenHash: "h", type: "signup" });
    });

    it("lets the endpoints be overridden", async () => {
      const { client, fetchFn } = setup({
        SignUp: "/v2/register",
        ResendConfirmEmail: "/v2/resend",
        ConfirmEmail: "/v2/confirm",
      });
      await client.register(signUpBody);
      fetchFn.mockResolvedValue(jsonResponse(204));
      await client.resendConfirmEmail({ email: "a@b.c" });
      await client.confirmEmail({ tokenHash: "h", type: "signup" });
      expect(fetchFn.mock.calls.map((call) => String(call[0]))).toEqual([
        "https://auth.test/v2/register",
        "https://auth.test/v2/resend",
        "https://auth.test/v2/confirm",
      ]);
    });
  });
});
