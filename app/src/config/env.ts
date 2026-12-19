/**
 * Runtime configuration derived from Expo public environment variables.
 * Never place secrets here — EXPO_PUBLIC_* values are bundled into client builds.
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000'
).replace(/\/$/, '');
