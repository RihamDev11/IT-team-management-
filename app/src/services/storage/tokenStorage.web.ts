import type { TokenStorage } from './types';

/**
 * Web token storage implementation.
 * Tokens are NOT stored in JS-accessible storage (localStorage/sessionStorage) on web;
 * instead, the Flask backend sets secure HttpOnly cookies paired with CSRF protection (Step 2).
 */
export const tokenStorage: TokenStorage = {
  async getAccessToken() {
    return null;
  },
  async getRefreshToken() {
    return null;
  },
  async setTokens() {
    // No-op on web: backend manages HttpOnly auth cookies.
  },
  async clearTokens() {
    // No-op on web: backend clears HttpOnly auth cookies on logout.
  },
};

export type { TokenStorage } from './types';
