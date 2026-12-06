import type { Account, AuthUser } from "../../auth/models";

const isAuthUser = (value: unknown): value is AuthUser => {
  if (typeof value !== "object" || value === null) return false;
  const { id, email } = value as Record<string, unknown>;
  return typeof id === "number" && typeof email === "string";
};

/** @returns the stored user snapshot, or an empty account when missing or invalid */
export const readStoredAccount = (key: string): Account => {
  try {
    const raw = localStorage.getItem(key);
    const stored: unknown = raw ? JSON.parse(raw) : null;
    const user =
      typeof stored === "object" && stored !== null
        ? (stored as Record<string, unknown>).user
        : undefined;
    return isAuthUser(user) ? { user } : {};
  } catch {
    return {};
  }
};

/** Keeps the account snapshot for offline starts */
export const storeAccount = (key: string, account: Account): void => {
  try {
    localStorage.setItem(key, JSON.stringify(account));
  } catch (error) {
    console.warn(error);
  }
};

export const removeStoredAccount = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.warn(error);
  }
};

/** @returns whether the browser was left in guest mode */
export const readGuestFlag = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
};

/** @param guest - whether guest mode is on; false removes the flag */
export const storeGuestFlag = (key: string, guest: boolean): void => {
  try {
    if (guest) localStorage.setItem(key, "true");
    else localStorage.removeItem(key);
  } catch (error) {
    console.warn(error);
  }
};
