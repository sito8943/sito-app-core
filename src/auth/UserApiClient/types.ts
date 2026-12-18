import type { RECOVERY_TOKEN_TYPE } from "./constants";

/** Reset from a `token_hash` recovery link */
export interface TokenHashResetRequest {
  tokenHash: string;
  type: typeof RECOVERY_TOKEN_TYPE;
  newPassword: string;
}

/** Reset from a link that carries session tokens */
export interface AccessTokenResetRequest {
  accessToken: string;
  refreshToken?: string;
  newPassword: string;
}

export type ResetPasswordRequest = TokenHashResetRequest | AccessTokenResetRequest;

/** Sign-up body; `TExtra` adds app-specific fields (username, locale…) */
export type RegisterRequest<TExtra extends object = object> = {
  email: string;
  password: string;
  /** Password repeated, as the sito-auth sign-up form sends it */
  rPassword: string;
} & TExtra;

export interface RegisterOptions {
  /**
   * When set and the server answers with tokens, the session is started with
   * this `remember` value. When omitted nothing is stored (the account may
   * still need its email confirmed).
   */
  rememberMe?: boolean;
}

export interface ResendConfirmEmailRequest {
  email: string;
  /** URL the confirmation email link opens */
  redirectTo?: string;
}

/** Confirmation from the `token_hash` of the email link */
export interface ConfirmEmailRequest {
  tokenHash: string;
  /** Link type, e.g. "signup" or "email" */
  type: string;
}
