import { apiRequest } from '@/services/apiClient';
import { tokenStorage } from '@/services/storage/tokenStorage';

jest.mock('@/services/storage/tokenStorage', () => ({
  tokenStorage: {
    platform: 'native',
    getAccessToken: jest.fn(),
    getRefreshToken: jest.fn(),
    setTokens: jest.fn(),
    clearTokens: jest.fn(),
    getCsrfToken: jest.fn(),
  },
}));

const mockedStorage = tokenStorage as {
  platform: 'web' | 'native';
  getAccessToken: jest.Mock;
  getRefreshToken: jest.Mock;
  setTokens: jest.Mock;
  clearTokens: jest.Mock;
  getCsrfToken: jest.Mock;
};

describe('apiClient auth transport', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn() as jest.Mock;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('attaches Bearer token on native and retries once after refresh on 401', async () => {
    mockedStorage.platform = 'native';
    mockedStorage.getAccessToken
      .mockResolvedValueOnce('expired-access')
      .mockResolvedValueOnce('fresh-access');
    mockedStorage.getRefreshToken.mockResolvedValueOnce('old-refresh');
    mockedStorage.setTokens.mockResolvedValueOnce(undefined);

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'expired' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'fresh-access',
          refresh_token: 'new-refresh',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ user: { id: 1, email: 'nat@example.com' } }),
      });

    const result = await apiRequest<{ user: { email: string } }>('/api/auth/me');

    expect(result.user.email).toBe('nat@example.com');
    expect(mockedStorage.setTokens).toHaveBeenCalledWith(
      'fresh-access',
      'new-refresh'
    );

    const firstCall = (global.fetch as jest.Mock).mock.calls[0];
    expect(firstCall[1].headers['X-Client-Platform']).toBe('native');
    expect(firstCall[1].headers.Authorization).toBe('Bearer expired-access');
    expect(firstCall[1].credentials).toBe('omit');

    const retryCall = (global.fetch as jest.Mock).mock.calls[2];
    expect(retryCall[1].headers.Authorization).toBe('Bearer fresh-access');
  });

  it('uses credentials: include and X-CSRF-Token on unsafe web requests', async () => {
    mockedStorage.platform = 'web';
    mockedStorage.getCsrfToken.mockReturnValue('csrf-abc-123');

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ message: 'Logged out.' }),
    });

    await apiRequest('/api/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });

    const call = (global.fetch as jest.Mock).mock.calls[0];
    expect(call[1].credentials).toBe('include');
    expect(call[1].headers['X-Client-Platform']).toBe('web');
    expect(call[1].headers['X-CSRF-Token']).toBe('csrf-abc-123');
    expect(call[1].headers.Authorization).toBeUndefined();
  });

  it('clears tokens when refresh fails on 401', async () => {
    mockedStorage.platform = 'native';
    mockedStorage.getAccessToken.mockResolvedValueOnce('expired-access');
    mockedStorage.getRefreshToken.mockResolvedValueOnce('revoked-refresh');
    mockedStorage.clearTokens.mockResolvedValueOnce(undefined);

    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'expired' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'invalid refresh' }),
      });

    await expect(apiRequest('/api/auth/me')).rejects.toThrow('expired');
    expect(mockedStorage.clearTokens).toHaveBeenCalledTimes(1);
  });
});
