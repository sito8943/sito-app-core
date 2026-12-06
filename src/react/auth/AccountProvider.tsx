import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Account, AuthUser } from "../../auth/models";
import type { UserApiClient } from "../../auth/UserApiClient";
import { isHttpError } from "../../http";
import {
  readGuestFlag,
  readStoredAccount,
  removeStoredAccount,
  storeAccount,
  storeGuestFlag,
} from "./utils";

/** sito-auth statuses that mean the stored session is no longer valid */
export const INVALID_SESSION_STATUSES: readonly number[] = [400, 401, 403];

/** The `UserApiClient` methods the provider uses (fakeable in tests) */
export type AccountClient = Pick<
  UserApiClient,
  "hasSession" | "onSessionChange" | "getSession" | "signIn" | "signOut"
>;

export interface AccountContextValue {
  account: Account;
  /** Signed in with a Sito account */
  isAuthenticated: boolean;
  /** Using the app without an account; data stays in this browser */
  isGuest: boolean;
  /** Signed in or guest: may open the app */
  hasAccess: boolean;
  /** True while the stored session is validated against sito-auth */
  isLoading: boolean;
  /** Signs in and stores the account; rejects with the HttpError on failure */
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  /** Starts guest mode (no-op unless `guest.enabled`) */
  continueAsGuest: () => void;
  /** Revokes the tokens (or leaves guest mode) and clears the local account */
  signOut: () => Promise<void>;
}

export interface AccountProviderProps {
  children: ReactNode;
  client: AccountClient;
  /** localStorage key of the signed-in user snapshot (offline starts) */
  userStorageKey: string;
  /** Guest mode, off by default */
  guest?: { enabled: boolean; storageKey: string };
  /** Skips session restore and starts with this account (tests) */
  initialAccount?: Account;
  /** Called whenever the account is cleared (sign-out, failed refresh, other tab): drop cached data here */
  onSignOut?: () => void;
  /** Called after a successful sign-in, before the account is set: drop the previous user's data here */
  onSignIn?: (user: AuthUser) => void;
}

const AccountContext = createContext<AccountContextValue | undefined>(undefined);

/** Signed-in user state, kept in sync with the session */
export const AccountProvider = ({
  children,
  client,
  userStorageKey,
  guest,
  initialAccount,
  onSignOut,
  onSignIn,
}: AccountProviderProps) => {
  const guestEnabled = guest?.enabled === true;
  const guestKey = guest?.storageKey;

  const [account, setAccount] = useState<Account>(() => {
    if (initialAccount) return initialAccount;
    if (client.hasSession()) return readStoredAccount(userStorageKey);
    return guestEnabled && guestKey && readGuestFlag(guestKey) ? { guest: true } : {};
  });
  const [isLoading, setIsLoading] = useState(() => !initialAccount && client.hasSession());

  // Every way out of the session lands here
  const clearAccount = useCallback(() => {
    setAccount({});
    removeStoredAccount(userStorageKey);
    if (guestKey) storeGuestFlag(guestKey, false);
    onSignOut?.();
  }, [userStorageKey, guestKey, onSignOut]);

  // The session can end anywhere (failed refresh, other tab, sign-out)
  useEffect(
    () =>
      client.onSessionChange((tokens) => {
        if (!tokens) clearAccount();
      }),
    [client, clearAccount]
  );

  // Validate the stored session once on mount
  useEffect(() => {
    if (initialAccount || !client.hasSession()) return;

    let cancelled = false;
    const restore = async () => {
      try {
        const user = await client.getSession();
        if (cancelled) return;
        setAccount({ user });
        storeAccount(userStorageKey, { user });
      } catch (error) {
        if (cancelled) return;
        if (isHttpError(error, ...INVALID_SESSION_STATUSES)) {
          await client.signOut();
          clearAccount();
        } else {
          // Offline or server down: keep the stored account
          console.warn(error);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void restore();

    return () => {
      cancelled = true;
    };
  }, [initialAccount, client, clearAccount, userStorageKey]);

  const signIn = useCallback<AccountContextValue["signIn"]>(
    async (email, password, rememberMe) => {
      const user = await client.signIn(email, password, rememberMe);
      if (guestKey) storeGuestFlag(guestKey, false);
      onSignIn?.(user);
      setAccount({ user });
      storeAccount(userStorageKey, { user });
    },
    [client, guestKey, onSignIn, userStorageKey]
  );

  const continueAsGuest = useCallback(() => {
    if (!guestEnabled || !guestKey) return;
    storeGuestFlag(guestKey, true);
    setAccount({ guest: true });
  }, [guestEnabled, guestKey]);

  const isGuest = account.user === undefined && account.guest === true;

  const signOut = useCallback(async () => {
    clearAccount();
    // A guest has no tokens to revoke
    if (!isGuest) await client.signOut();
  }, [client, clearAccount, isGuest]);

  const value = useMemo<AccountContextValue>(
    () => ({
      account,
      isAuthenticated: account.user !== undefined,
      isGuest,
      hasAccess: account.user !== undefined || isGuest,
      isLoading,
      signIn,
      continueAsGuest,
      signOut,
    }),
    [account, isGuest, isLoading, signIn, continueAsGuest, signOut]
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
};

export const useAccount = (): AccountContextValue => {
  const context = useContext(AccountContext);
  if (context === undefined) throw new Error("useAccount must be used within an AccountProvider");
  return context;
};
