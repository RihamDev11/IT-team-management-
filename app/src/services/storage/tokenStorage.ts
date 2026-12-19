/**
 * Default TypeScript entry point for platform-specific token storage.
 * Metro automatically resolves `tokenStorage.native.ts` on iOS/Android
 * and `tokenStorage.web.ts` on Web.
 */
export { tokenStorage } from './tokenStorage.native';
export type { ClientPlatform, TokenStorage } from './types';
