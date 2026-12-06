import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AccountProvider, useAccount } from "../../src/react";
import type { AccountClient } from "../../src/react";
import { HttpError } from "../../src";
import type { AuthUser, SessionListener } from "../../src";

const USER: AuthUser = {
  id: 1,
  username: "sito",
  email: "s@t.dev",
  admin: false,
  emailConfirmed: true,
};

const fakeClient = (overrides: Partial<AccountClient> & { session?: boolean } = {}) => {
  const listeners = new Set<SessionListener>();
  let hasSession = overrides.session ?? false;
  const client = {
    hasSession: () => hasSession,
    onSessionChange: (listener: SessionListener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSession: vi.fn(async () => USER),
    signIn: vi.fn(async () => {
      hasSession = true;
      return USER;
    }),
    signOut: vi.fn(async () => {
      hasSession = false;
    }),
    ...overrides,
  } as AccountClient;
  return { client, emit: (t: null) => listeners.forEach((l) => l(t)) };
};

const setup = (
  client: AccountClient,
  props: Partial<Parameters<typeof AccountProvider>[0]> = {}
) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AccountProvider client={client} userStorageKey="user_key" {...props}>
      {children}
    </AccountProvider>
  );
  return renderHook(() => useAccount(), { wrapper });
};

describe("AccountProvider", () => {
  it("throws without a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAccount())).toThrow(/AccountProvider/);
  });

  it("starts empty without a session", () => {
    const { result } = setup(fakeClient().client);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.hasAccess).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  it("signs in, stores the snapshot and calls onSignIn", async () => {
    const onSignIn = vi.fn();
    const { result } = setup(fakeClient().client, { onSignIn });
    await act(() => result.current.signIn("s@t.dev", "pw", true));
    expect(result.current.isAuthenticated).toBe(true);
    expect(onSignIn).toHaveBeenCalledWith(USER);
    expect(JSON.parse(localStorage.getItem("user_key") ?? "{}")).toEqual({ user: USER });
  });

  it("signs out: revokes, clears the snapshot and calls onSignOut", async () => {
    const onSignOut = vi.fn();
    const { client } = fakeClient();
    const { result } = setup(client, { onSignOut });
    await act(() => result.current.signIn("s@t.dev", "pw", true));
    await act(() => result.current.signOut());
    expect(client.signOut).toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem("user_key")).toBeNull();
    expect(onSignOut).toHaveBeenCalled();
  });

  it("restores a stored session on mount", async () => {
    localStorage.setItem("user_key", JSON.stringify({ user: USER }));
    const { result } = setup(fakeClient({ session: true }).client);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it("signs out when the stored session is rejected", async () => {
    const { client } = fakeClient({
      session: true,
      getSession: vi.fn(async () => {
        throw new HttpError(401, "expired");
      }),
    });
    const { result } = setup(client);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(client.signOut).toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("keeps the stored account when offline", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.setItem("user_key", JSON.stringify({ user: USER }));
    const { client } = fakeClient({
      session: true,
      getSession: vi.fn(async () => {
        throw new HttpError(0, "offline");
      }),
    });
    const { result } = setup(client);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(true);
  });

  it("clears the account when the session ends elsewhere", async () => {
    const { client, emit } = fakeClient();
    const { result } = setup(client);
    await act(() => result.current.signIn("s@t.dev", "pw", true));
    act(() => emit(null));
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("ignores guest mode unless enabled", () => {
    const { result } = setup(fakeClient().client);
    act(() => result.current.continueAsGuest());
    expect(result.current.isGuest).toBe(false);
  });

  it("supports guest mode with its own storage key and leaves it on sign-out", async () => {
    const guest = { enabled: true, storageKey: "guest_key" };
    const { client } = fakeClient();
    const first = setup(client, { guest });
    act(() => first.result.current.continueAsGuest());
    expect(first.result.current.isGuest).toBe(true);
    expect(first.result.current.hasAccess).toBe(true);
    expect(localStorage.getItem("guest_key")).toBe("true");
    first.unmount();

    const second = setup(client, { guest });
    expect(second.result.current.isGuest).toBe(true);
    await act(() => second.result.current.signOut());
    expect(client.signOut).not.toHaveBeenCalled();
    expect(second.result.current.isGuest).toBe(false);
    expect(localStorage.getItem("guest_key")).toBeNull();
  });

  it("uses initialAccount and skips restore", () => {
    const { client } = fakeClient({ session: true });
    const { result } = setup(client, { initialAccount: { user: USER } });
    expect(result.current.isLoading).toBe(false);
    expect(client.getSession).not.toHaveBeenCalled();
  });
});
