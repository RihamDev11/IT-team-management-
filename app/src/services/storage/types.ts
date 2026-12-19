/**
 * Shared interface for platform-specific token storage.
 * - Native (.native.ts): stores JWTs in expo-secure-store (Step 2).
 * - Web (.web.ts): relies on secure HttpOnly cookies managed by Flask (Step 2).
 */
export interface TokenStorage {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setTokens(accessToken: string, refreshToken: string): Promise<void>;
  clearTokens(): Promise<void>;
}
