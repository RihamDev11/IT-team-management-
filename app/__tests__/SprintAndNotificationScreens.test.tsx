import { fireEvent, render, screen } from '@testing-library/react-native';

import NotificationsScreen from '../app/notifications';
import SprintsScreen from '../app/sprints';
import { useAuth } from '@/context/AuthContext';
import SprintForm from '@/components/SprintForm';
import { createSprint, fetchVisibleSprints } from '@/services/sprintsApi';

jest.mock('@/context/AuthContext');
jest.mock('@/services/sprintsApi');
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return {
    Link: Text,
    Redirect: ({ href }: { href: string }) => <Text>{href}</Text>,
    useFocusEffect: (effect: React.EffectCallback) => require('react').useEffect(effect, [effect]),
  };
});

const mockedUseAuth = jest.mocked(useAuth);
const auth = {
  isLoading: false,
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  refreshUser: jest.fn(),
};

const user = { id: 1, full_name: 'Demo', email: 'demo@example.test', role: 'developer' as const, is_active: true, created_at: null };

test('Notifications displays its empty state and protects direct access', async () => {
  mockedUseAuth.mockReturnValue({ ...auth, user: null });
  const { rerender } = await render(<NotificationsScreen />);
  expect(screen.getByText('/login')).toBeTruthy();

  mockedUseAuth.mockReturnValue({
    ...auth,
    user,
  });
  await rerender(<NotificationsScreen />);
  expect(screen.getByRole('header', { name: 'No notification data yet' })).toBeTruthy();
  expect(screen.getByText('Back to dashboard')).toBeTruthy();
});

test('My Sprint renders real project sprint details after sign-in', async () => {
  mockedUseAuth.mockReturnValue({ ...auth, user: null });
  const { rerender } = await render(<SprintsScreen />);
  expect(screen.getByText('/login')).toBeTruthy();

  jest.mocked(fetchVisibleSprints).mockResolvedValueOnce([{
    id: 1, project_id: 8, projectName: 'Platform', name: 'Sprint one', goal: 'Ship the login screen',
    start_date: '2027-01-01', end_date: '2027-01-07',
  }]);
  mockedUseAuth.mockReturnValue({ ...auth, user });
  await rerender(<SprintsScreen />);
  expect(await screen.findByRole('header', { name: 'Sprint one' })).toBeTruthy();
  expect(screen.getByText('Platform')).toBeTruthy();
  expect(screen.getByText('2027-01-01 to 2027-01-07')).toBeTruthy();
});

test('the project form submits dates and displays the created sprint', async () => {
  const input = { name: 'Sprint one', goal: 'Ship login', start_date: '2027-01-01', end_date: '2027-01-07' };
  jest.mocked(createSprint).mockResolvedValueOnce({ ...input, id: 3, project_id: 8 });
  await render(<SprintForm projectId={8} />);
  await fireEvent.changeText(screen.getByLabelText('Sprint name'), input.name);
  await fireEvent.changeText(screen.getByLabelText('Sprint goal'), input.goal);
  await fireEvent.changeText(screen.getByLabelText('Start date'), input.start_date);
  await fireEvent.changeText(screen.getByLabelText('End date'), input.end_date);
  await fireEvent.press(screen.getByRole('button', { name: 'Create sprint' }));
  expect(createSprint).toHaveBeenCalledWith(8, input);
  expect(await screen.findByText('Sprint one was created.')).toBeTruthy();
});
