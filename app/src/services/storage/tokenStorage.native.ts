import type { TokenStorage } from './types';

/**
 * Native token storage stub.
 * Step 2 will wire this to `expo-secure-store` for encrypted on-device storage.
 */
export const tokenStorage: TokenStorage = {
  async getAccessToken() {
    return null;
  },
  async getRefreshToken() {
    return null;
  },
  async setTokens() {
    // Implemented with expo-secure-store in Step 2.
  },
  async clearTokens() {
    // Implemented with expo-secure-store in Step 2.
  },
};

export type { TokenStorage } from './types';
