import { API_URL } from '@/config/env';

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

/**
 * Check backend availability via GET /api/health.
 * Sends credentials on web so future HttpOnly auth cookies work consistently.
 */
export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_URL}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}
