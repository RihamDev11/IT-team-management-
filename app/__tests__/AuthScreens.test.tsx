import { fireEvent, render, waitFor } from '@testing-library/react-native';

import LoginScreen from '../app/login';
import RegisterScreen from '../app/register';
import { useAuth } from '@/context/AuthContext';

const mockReplace = jest.fn();

jest.mock('@/context/AuthContext');
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useRouter: () => ({ replace: mockReplace }),
}));

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('Auth screens', () => {
  const loginMock = jest.fn();
  const registerMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      login: loginMock,
      register: registerMock,
      logout: jest.fn(),
      refreshUser: jest.fn(),
    });
  });

  it('validates login fields and navigates on success', async () => {
    loginMock.mockResolvedValueOnce({
      id: 1,
      email: 'alice@example.com',
      full_name: 'Alice',
      role: 'developer',
      is_active: true,
      created_at: null,
    });

    const { getByLabelText, getByRole, getByText } = render(<LoginScreen />);

    fireEvent.press(getByRole('button', { name: 'Sign in' }));
    expect(getByText('Please enter your email and password.')).toBeTruthy();

    fireEvent.changeText(getByLabelText('Email'), 'alice@example.com');
    fireEvent.changeText(getByLabelText('Password'), 'password123');
    fireEvent.press(getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('alice@example.com', 'password123');
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
  });

  it('shows server error on failed login', async () => {
    loginMock.mockRejectedValueOnce(new Error('Invalid email or password.'));

    const { getByLabelText, getByRole, getByText } = render(<LoginScreen />);

    fireEvent.changeText(getByLabelText('Email'), 'alice@example.com');
    fireEvent.changeText(getByLabelText('Password'), 'wrongpass');
    fireEvent.press(getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(getByText('Invalid email or password.')).toBeTruthy();
    });
  });

  it('enforces minimum 8-char password and registers user', async () => {
    registerMock.mockResolvedValueOnce({
      id: 2,
      email: 'bob@example.com',
      full_name: 'Bob',
      role: 'developer',
      is_active: true,
      created_at: null,
    });

    const { getByLabelText, getByRole, getByText } = render(<RegisterScreen />);

    fireEvent.changeText(getByLabelText('Full name'), 'Bob');
    fireEvent.changeText(getByLabelText('Email'), 'bob@example.com');
    fireEvent.changeText(getByLabelText('Password'), 'short');
    fireEvent.press(getByRole('button', { name: 'Create account' }));

    expect(
      getByText('Password must be at least 8 characters long.')
    ).toBeTruthy();
    expect(registerMock).not.toHaveBeenCalled();

    fireEvent.changeText(getByLabelText('Password'), 'strongpass123');
    fireEvent.press(getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith(
        'Bob',
        'bob@example.com',
        'strongpass123'
      );
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
  });
});
