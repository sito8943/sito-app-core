import type { HttpClient, RefreshedTokens, SessionListener, SessionManager } from "../../http";

import type { AuthDto, AuthUser } from "../models";

import { DEFAULT_AUTH_ENDPOINTS } from "./constants";
import type { AuthEndpoints } from "./constants";
import type {
  ConfirmEmailRequest,
  RegisterOptions,
  RegisterRequest,
  ResendConfirmEmailRequest,
  ResetPasswordRequest,
} from "./types";
import { parseAuthDto, toAuthUser, toRefreshedTokens } from "./utils";

/**
 * sito-auth client: sign-in, session, sign-out and password flows
 */
export class UserApiClient {
  private readonly http: HttpClient;
  private readonly session: SessionManager;
  private readonly endpoints: AuthEndpoints;

  /**
   * @param http - client bound to the sito-auth base URL
   * @param session - token owner shared with the other API clients
   * @param endpoints - overrides of the default sito-auth paths
   */
  constructor(http: HttpClient, session: SessionManager, endpoints: Partial<AuthEndpoints> = {}) {
    this.http = http;
    this.session = session;
    this.endpoints = { ...DEFAULT_AUTH_ENDPOINTS, ...endpoints };
  }

  /**
   * Signs in and stores the tokens
   * @param email - account email
   * @param password - plain password (sent over HTTPS)
   * @param rememberMe - keep the session (issues a refresh token)
   * @returns the signed-in user
   */
  async signIn(email: string, password: string, rememberMe: boolean): Promise<AuthUser> {
    const dto = parseAuthDto(
      await this.http.post<unknown>(
        this.endpoints.SignIn,
        { email, password, rememberMe },
        { auth: false }
      )
    );
    this.session.start({ ...toRefreshedTokens(dto), remember: rememberMe });
    return toAuthUser(dto);
  }

  /**
   * Exchanges a refresh token. Used by the SessionManager only.
   * @param refreshToken - current refresh token (revoked by the server)
   * @returns the new tokens
   */
  async refresh(refreshToken: string): Promise<RefreshedTokens> {
    const dto = parseAuthDto(
      await this.http.post<unknown>(this.endpoints.Refresh, { refreshToken }, { auth: false })
    );
    return toRefreshedTokens(dto);
  }

  /**
   * @param listener - called with the tokens, or null when the session ends
   * @returns unsubscribe function
   */
  onSessionChange(listener: SessionListener): () => void {
    return this.session.subscribe(listener);
  }

  /** @returns whether tokens are stored */
  hasSession(): boolean {
    return this.session.hasSession();
  }

  /**
   * Validates the stored session against sito-auth
   * @returns the signed-in user
   */
  async getSession(): Promise<AuthUser> {
    return toAuthUser(parseAuthDto(await this.http.get<unknown>(this.endpoints.Session)));
  }

  /**
   * Revokes the refresh token and clears the local session. Never throws.
   */
  async signOut(): Promise<void> {
    const tokens = this.session.getTokens();
    this.session.clear();
    if (!tokens) return;
    try {
      await this.http.post(
        this.endpoints.SignOut,
        { refreshToken: tokens.refreshToken },
        {
          auth: false,
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
        }
      );
    } catch (error) {
      console.warn(error);
    }
  }

  /**
   * Sends the reset-password email
   * @param email - account email
   * @param redirectTo - URL the email link opens
   */
  async forgotPassword(email: string, redirectTo: string): Promise<void> {
    await this.http.post(this.endpoints.ForgotPassword, { email, redirectTo }, { auth: false });
  }

  /**
   * Sets a new password from a recovery link
   * @param request - token from the link plus the new password
   */
  async resetPassword(request: ResetPasswordRequest): Promise<void> {
    await this.http.post(this.endpoints.ResetPassword, request, { auth: false });
  }

  /**
   * Changes the password of the signed-in user. sito-auth revokes every
   * token afterwards, so the caller should sign out.
   * @param currentPassword - current password
   * @param newPassword - new password
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.http.post(this.endpoints.ChangePassword, {
      currentPassword,
      newPassword,
    });
  }

  /**
   * Creates an account (sito-auth `sign-up`). Stores no session unless
   * `options.rememberMe` is given and the server returned tokens.
   * @param data - email, password, repeated password and any extra fields
   * @param options - whether to start a session from the response
   * @returns the created account and the tokens the server issued
   */
  async register<TExtra extends object = object>(
    data: RegisterRequest<TExtra>,
    options: RegisterOptions = {}
  ): Promise<AuthDto> {
    const dto = parseAuthDto(
      await this.http.post<unknown>(this.endpoints.SignUp, data, { auth: false })
    );
    if (options.rememberMe !== undefined)
      this.session.start({ ...toRefreshedTokens(dto), remember: options.rememberMe });
    return dto;
  }

  /** Alias of {@link UserApiClient.register} */
  signUp = this.register.bind(this);

  /**
   * Sends the confirmation email again
   * @param data - account email and optional redirect URL
   */
  async resendConfirmEmail(data: ResendConfirmEmailRequest): Promise<void> {
    await this.http.post(this.endpoints.ResendConfirmEmail, data, { auth: false });
  }

  /**
   * Confirms an email address from the link's token hash
   * @param data - `tokenHash` and link `type` from the email link
   */
  async confirmEmail(data: ConfirmEmailRequest): Promise<void> {
    await this.http.post(this.endpoints.ConfirmEmail, data, { auth: false });
  }
}
