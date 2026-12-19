/**
 * Shared interface for platform-specific authentication token & CSRF handling.
 * - Native (.native.ts): stores JWTs in expo-secure-store and sends Bearer headers.
 * - Web (.web.ts): relies on HttpOnly cookies managed by Flask and reads the
 *   non-HttpOnly CSRF cookie to echo in `X-CSRF-Token` on unsafe requests.
 */
export type ClientPlatform = 'web' | 'native';

export interface TokenStorage {
  readonly platform: ClientPlatform;
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setTokens(accessToken: string, refreshToken: string): Promise<void>;
  clearTokens(): Promise<void>;
  getCsrfToken(): string | null;
}
