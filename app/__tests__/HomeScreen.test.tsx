import { fireEvent, render, waitFor } from '@testing-library/react-native';

import HomeScreen from '../app/index';
import * as api from '@/services/api';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/services/api');
jest.mock('@/context/AuthContext');
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

const mockedFetchHealth = api.fetchHealth as jest.MockedFunction<
  typeof api.fetchHealth
>;
const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      refreshUser: jest.fn(),
    });
  });

  it('displays online backend status and auth actions when signed out', async () => {
    mockedFetchHealth.mockResolvedValueOnce({
      status: 'ok',
      service: 'devflow-api',
      version: '0.2.0',
    });

    const { getByText } = render(<HomeScreen />);

    expect(getByText('DevFlow')).toBeTruthy();
    expect(getByText('Sign in')).toBeTruthy();
    expect(getByText('Create account')).toBeTruthy();

    await waitFor(() => {
      expect(getByText('Online')).toBeTruthy();
      expect(getByText('devflow-api v0.2.0 (ok)')).toBeTruthy();
    });
  });

  it('displays signed-in user info and calls logout on Sign out', async () => {
    const logoutMock = jest.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      user: {
        id: 1,
        full_name: 'Alice Dev',
        email: 'alice@example.com',
        role: 'developer',
        is_active: true,
        created_at: null,
      },
      isLoading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: logoutMock,
      refreshUser: jest.fn(),
    });
    mockedFetchHealth.mockResolvedValueOnce({
      status: 'ok',
      service: 'devflow-api',
      version: '0.2.0',
    });

    const { getByText, getByRole } = render(<HomeScreen />);

    expect(getByText('Alice Dev')).toBeTruthy();
    expect(getByText('alice@example.com')).toBeTruthy();
    expect(getByText('developer')).toBeTruthy();

    fireEvent.press(getByRole('button', { name: 'Sign out' }));
    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
  });

  it('displays offline status and retries when button is pressed', async () => {
    mockedFetchHealth
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValueOnce({
        status: 'ok',
        service: 'devflow-api',
        version: '0.2.0',
      });

    const { getByText, getByRole } = render(<HomeScreen />);

    await waitFor(() => {
      expect(getByText('Offline')).toBeTruthy();
    });

    fireEvent.press(getByRole('button', { name: 'Retry backend health check' }));

    await waitFor(() => {
      expect(getByText('Online')).toBeTruthy();
    });
    expect(mockedFetchHealth).toHaveBeenCalledTimes(2);
  });
});
