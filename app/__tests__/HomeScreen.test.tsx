import { fireEvent, render, waitFor } from '@testing-library/react-native';

import HomeScreen from '../app/index';
import * as api from '@/services/api';

jest.mock('@/services/api');

const mockedFetchHealth = api.fetchHealth as jest.MockedFunction<
  typeof api.fetchHealth
>;

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('displays online backend status when health check succeeds', async () => {
    mockedFetchHealth.mockResolvedValueOnce({
      status: 'ok',
      service: 'devflow-api',
      version: '0.1.0',
    });

    const { getByText } = render(<HomeScreen />);

    expect(getByText('DevFlow')).toBeTruthy();

    await waitFor(() => {
      expect(getByText('Online')).toBeTruthy();
      expect(getByText('devflow-api v0.1.0 (ok)')).toBeTruthy();
    });
  });

  it('displays offline status and retries when button is pressed', async () => {
    mockedFetchHealth
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValueOnce({
        status: 'ok',
        service: 'devflow-api',
        version: '0.1.0',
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
