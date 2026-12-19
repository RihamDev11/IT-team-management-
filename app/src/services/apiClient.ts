import { API_URL } from '@/config/env';
import { tokenStorage } from '@/services/storage/tokenStorage';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  skipAuthRefresh?: boolean;
  headers?: Record<string, string>;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function buildHeaders(
  method: string,
  extra?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client-Platform': tokenStorage.platform,
    ...extra,
  };

  if (tokenStorage.platform === 'native') {
    const accessToken = await tokenStorage.getAccessToken();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  } else if (UNSAFE_METHODS.has(method)) {
    const csrfToken = tokenStorage.getCsrfToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  return headers;
}

async function performRefresh(): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Client-Platform': tokenStorage.platform,
      };

      let body: string | undefined;
      if (tokenStorage.platform === 'native') {
        const refreshToken = await tokenStorage.getRefreshToken();
        if (!refreshToken) {
          return false;
        }
        body = JSON.stringify({ refresh_token: refreshToken });
      } else {
        const csrfToken = tokenStorage.getCsrfToken();
        if (csrfToken) {
          headers['X-CSRF-Token'] = csrfToken;
        }
      }

      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers,
        body,
        credentials: tokenStorage.platform === 'web' ? 'include' : 'omit',
      });

      if (!response.ok) {
        await tokenStorage.clearTokens();
        return false;
      }

      if (tokenStorage.platform === 'native') {
        const data = (await response.json()) as {
          access_token?: string;
          refresh_token?: string;
        };
        if (data.access_token && data.refresh_token) {
          await tokenStorage.setTokens(data.access_token, data.refresh_token);
          return true;
        }
        await tokenStorage.clearTokens();
        return false;
      }

      return true;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // Non-JSON response body.
  }
  return `Request failed with status ${response.status}`;
}

/**
 * Shared API request helper for both Web (cookies + CSRF) and Native (Bearer tokens).
 * Retries once on HTTP 401 after attempting a single deduplicated token refresh.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = await buildHeaders(method, options.headers);

  let serializedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(options.body);
  }

  const execute = async (reqHeaders: Record<string, string>) =>
    fetch(`${API_URL}${path}`, {
      method,
      headers: reqHeaders,
      body: serializedBody,
      credentials: tokenStorage.platform === 'web' ? 'include' : 'omit',
    });

  let response = await execute(headers);

  if (response.status === 401 && !options.skipAuthRefresh) {
    const refreshed = await performRefresh();
    if (refreshed) {
      const retryHeaders = await buildHeaders(method, options.headers);
      if (options.body !== undefined) {
        retryHeaders['Content-Type'] = 'application/json';
      }
      response = await execute(retryHeaders);
    }
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
