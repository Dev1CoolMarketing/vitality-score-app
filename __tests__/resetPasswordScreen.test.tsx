import { fireEvent, render, waitFor } from '@testing-library/react-native';
import ResetPasswordScreen from '@/app/(auth)/reset';
import { getSupabaseClient } from '@/lib/supabase';

const mockSearchParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('expo-linking', () => ({
  useURL: () => null,
}));

jest.mock('@/lib/startupTrace', () => ({
  recordStartupTrace: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: jest.fn(),
  getSupabaseInitErrorMessage: () => null,
  getSupabaseUserFacingErrorMessage: () => 'Supabase unavailable',
}));

const mockGetSupabaseClient = getSupabaseClient as jest.MockedFunction<typeof getSupabaseClient>;

function buildSupabaseMock(overrides?: {
  verifyOtp?: jest.Mock;
  setSession?: jest.Mock;
  updateUser?: jest.Mock;
}) {
  return {
    auth: {
      verifyOtp: overrides?.verifyOtp ?? jest.fn().mockResolvedValue({ error: null }),
      setSession: overrides?.setSession ?? jest.fn().mockResolvedValue({ error: null }),
      updateUser: overrides?.updateUser ?? jest.fn().mockResolvedValue({ error: null }),
    },
  };
}

describe('Reset password screen', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockSearchParams)) {
      delete mockSearchParams[key];
    }
    mockGetSupabaseClient.mockReset();
  });

  it('establishes a recovery session from a token_hash link and updates the password', async () => {
    const verifyOtp = jest.fn().mockResolvedValue({ error: null });
    const setSession = jest.fn();
    const updateUser = jest.fn().mockResolvedValue({ error: null });
    mockGetSupabaseClient.mockReturnValue(
      buildSupabaseMock({ verifyOtp, setSession, updateUser }) as never,
    );
    mockSearchParams.token_hash = 'recovery-hash-abc';

    const { getAllByPlaceholderText, getByText, findByText } = render(<ResetPasswordScreen />);

    await waitFor(() =>
      expect(verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 'recovery-hash-abc' }),
    );

    // The form only appears once the recovery session is established.
    await waitFor(() => expect(getAllByPlaceholderText('••••••••')).toHaveLength(2));

    const passwordInputs = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInputs[0], 'Secret123!');
    fireEvent.changeText(passwordInputs[1], 'Secret123!');
    fireEvent.press(getByText('Update password'));

    expect(await findByText('Password updated. You can sign in now.')).toBeTruthy();
    expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ password: 'Secret123!' }));
    // token_hash already established the session, so setSession must not run.
    expect(setSession).not.toHaveBeenCalled();
  });

  it('verifies the token_hash exactly once even across re-renders', async () => {
    const verifyOtp = jest.fn().mockResolvedValue({ error: null });
    mockGetSupabaseClient.mockReturnValue(buildSupabaseMock({ verifyOtp }) as never);
    mockSearchParams.token_hash = 'single-use-hash';

    const { rerender } = render(<ResetPasswordScreen />);
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(1));

    rerender(<ResetPasswordScreen />);
    rerender(<ResetPasswordScreen />);

    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(1));
  });

  it('surfaces an expired-link message when the token_hash is rejected', async () => {
    const verifyOtp = jest.fn().mockResolvedValue({ error: { message: 'otp_expired' } });
    mockGetSupabaseClient.mockReturnValue(buildSupabaseMock({ verifyOtp }) as never);
    mockSearchParams.token_hash = 'stale-hash';

    const { findByText } = render(<ResetPasswordScreen />);

    expect(await findByText('Reset link has expired. Please request a new one.')).toBeTruthy();
  });

  it('still supports implicit access_token/refresh_token links via setSession', async () => {
    const verifyOtp = jest.fn();
    const setSession = jest.fn().mockResolvedValue({ error: null });
    const updateUser = jest.fn().mockResolvedValue({ error: null });
    mockGetSupabaseClient.mockReturnValue(
      buildSupabaseMock({ verifyOtp, setSession, updateUser }) as never,
    );
    mockSearchParams.access_token = 'access-123';
    mockSearchParams.refresh_token = 'refresh-456';

    const { getAllByPlaceholderText, getByText, findByText } = render(<ResetPasswordScreen />);

    const passwordInputs = getAllByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInputs[0], 'Secret123!');
    fireEvent.changeText(passwordInputs[1], 'Secret123!');
    fireEvent.press(getByText('Update password'));

    expect(await findByText('Password updated. You can sign in now.')).toBeTruthy();
    expect(setSession).toHaveBeenCalledWith({
      access_token: 'access-123',
      refresh_token: 'refresh-456',
    });
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});
