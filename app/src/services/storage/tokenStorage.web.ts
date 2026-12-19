import type { TokenStorage } from './types';

const CSRF_COOKIE_NAME = 'csrf_token';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const encodedName = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedName)) {
      return decodeURIComponent(trimmed.slice(encodedName.length));
    }
  }
  return null;
}

/**
 * Web token storage implementation.
 * JWTs are never placed in localStorage or sessionStorage on web; Flask sets
 * HttpOnly cookies and a readable CSRF cookie paired with `X-CSRF-Token`.
 */
export const tokenStorage: TokenStorage = {
  platform: 'web',

  async getAccessToken() {
    return null;
  },

  async getRefreshToken() {
    return null;
  },

  async setTokens() {
    // Managed by backend Set-Cookie headers.
  },

  async clearTokens() {
    // Cleared by backend on /api/auth/logout.
  },

  getCsrfToken() {
    return readCookie(CSRF_COOKIE_NAME);
  },
};

export type { ClientPlatform, TokenStorage } from './types';
