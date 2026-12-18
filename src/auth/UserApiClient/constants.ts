/** Paths of the sito-auth endpoints, relative to the HttpClient base URL */
export interface AuthEndpoints {
  SignIn: string;
  SignOut: string;
  Refresh: string;
  Session: string;
  ForgotPassword: string;
  ResetPassword: string;
  ChangePassword: string;
  SignUp: string;
  ResendConfirmEmail: string;
  ConfirmEmail: string;
}

/** Default sito-auth paths; override any of them per client */
export const DEFAULT_AUTH_ENDPOINTS: Readonly<AuthEndpoints> = {
  SignIn: "/auth/sign-in",
  SignOut: "/auth/sign-out",
  Refresh: "/auth/refresh",
  Session: "/auth/session",
  ForgotPassword: "/auth/password/forgot",
  ResetPassword: "/auth/password/reset",
  ChangePassword: "/auth/password/change",
  SignUp: "/auth/sign-up",
  ResendConfirmEmail: "/auth/email/confirm/resend",
  ConfirmEmail: "/auth/email/confirm",
};

/** Only `recovery` links can reset a password */
export const RECOVERY_TOKEN_TYPE = "recovery";
