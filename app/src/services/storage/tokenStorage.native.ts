import * as SecureStore from 'expo-secure-store';

import type { TokenStorage } from './types';

const ACCESS_TOKEN_KEY = 'devflow_access_token';
const REFRESH_TOKEN_KEY = 'devflow_refresh_token';

/**
 * Native token storage backed by encrypted device storage (expo-secure-store).
 * Never imported on web — Metro selects tokenStorage.web.ts automatically.
 */
export const tokenStorage: TokenStorage = {
  platform: 'native',

  async getAccessToken() {
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  },

  async getRefreshToken() {
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },

  async setTokens(accessToken: string, refreshToken: string) {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
    ]);
  },

  async clearTokens() {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    ]);
  },

  getCsrfToken() {
    return null;
  },
};

export type { ClientPlatform, TokenStorage } from './types';
