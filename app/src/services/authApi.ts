
import { apiRequest } from '@/services/apiClient';
import { tokenStorage } from '@/services/storage/tokenStorage';

export type UserRole = 'admin' | 'developer' | 'manager';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string | null;
}

interface AuthResponse {
  user: User;
  auth_mode: 'cookie' | 'bearer';
  access_token?: string;
  refresh_token?: string;
}

interface MeResponse {
  user: User;
}

export async function registerApi(payload: {
  full_name: string;
  email: string;
  password: string;
}): Promise<User> {
  const data = await apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });

  if (
    tokenStorage.platform === 'native' &&
    data.access_token &&
    data.refresh_token
  ) {
    await tokenStorage.setTokens(data.access_token, data.refresh_token);
  }

  return data.user;
}

export async function loginApi(payload: {
  email: string;
  password: string;
}): Promise<User> {
  const data = await apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true,
  });

  if (
    tokenStorage.platform === 'native' &&
    data.access_token &&
    data.refresh_token
  ) {
    await tokenStorage.setTokens(data.access_token, data.refresh_token);
  }

  return data.user;
}

export async function logoutApi(): Promise<void> {
  try {
    let body: { refresh_token?: string } | undefined;

    if (tokenStorage.platform === 'native') {
      const refreshToken = await tokenStorage.getRefreshToken();

      if (refreshToken) {
        body = { refresh_token: refreshToken };
      }
    }

    await apiRequest<{ message: string }>('/api/auth/logout', {
      method: 'POST',
      body,
      skipAuthRefresh: true,
    });
  } finally {
    await tokenStorage.clearTokens();
  }
}

export async function fetchMeApi(): Promise<User> {
  const data = await apiRequest<MeResponse>('/api/auth/me', {
    method: 'GET',
  });

  return data.user;
}
