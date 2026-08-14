import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text, Pressable } from 'react-native';
import { useEffect } from 'react';
import { AuthProvider, CustomerProfileRequiredError } from '@/providers/AuthProvider';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import {
  LAST_AUTH_BRAND_METADATA_KEY,
  VITALITY_AUTH_EMAIL_BRAND,
} from '@/lib/authEmailBrand';
import { customersApi } from '@/lib/api/customers';
import { saveTokens, clearTokens, readTokens } from '@/lib/storage/tokenStorage';

const mockSupabaseClient = {
  auth: {
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    resend: jest.fn(),
    refreshSession: jest.fn(),
    signOut: jest.fn(),
  },
};

jest.mock('@/lib/api/auth', () => ({
  authApi: {
    login: jest.fn(),
    registerCustomer: jest.fn(),
    me: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
  },
}));

jest.mock('@/lib/api/customers', () => ({
  customersApi: {
    me: jest.fn(),
    addFavorite: jest.fn(),
    removeFavorite: jest.fn(),
    createProfile: jest.fn(),
    regenerateUsername: jest.fn(),
  },
}));

jest.mock('@/lib/storage/tokenStorage', () => ({
  saveTokens: jest.fn(),
  readTokens: jest.fn().mockResolvedValue(null),
  clearTokens: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: jest.fn(() => mockSupabaseClient),
  getSupabaseInitErrorMessage: jest.fn(() => 'Missing Supabase config'),
  getSupabaseUserFacingErrorMessage: jest.fn(
    () => 'Authentication is temporarily unavailable in this build. Please try again later.',
  ),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockSupabaseClient.auth.signInWithPassword.mockReset();
  mockSupabaseClient.auth.signUp.mockReset();
  mockSupabaseClient.auth.resend.mockReset();
  mockSupabaseClient.auth.refreshSession.mockReset();
  mockSupabaseClient.auth.signOut.mockReset();
  (authApi.me as jest.Mock).mockReset();
  (customersApi.me as jest.Mock).mockReset();
  (customersApi.createProfile as jest.Mock).mockReset();
  (saveTokens as jest.Mock).mockClear();
  (clearTokens as jest.Mock).mockClear();
  (readTokens as jest.Mock).mockResolvedValue(null);
  (customersApi.me as jest.Mock).mockResolvedValue({
    profile: { username: 'swift-otter-1234', name: 'Johnny', birthYear: 1985 },
    favorites: [],
  });
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

const session = {
  access_token: 'access-123',
  refresh_token: 'refresh-456',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
};

const profile = {
  id: 'user-1',
  email: 'demo@example.com',
  role: 'customer',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  customerProfile: { username: 'swift-otter-1234', name: 'Johnny', birthYear: 1985 },
};

function Harness() {
  const auth = useAuth();
  return (
    <>
      <Text testID="status">{auth.status}</Text>
      <Text testID="user-email">{auth.user?.email ?? ''}</Text>
      <Pressable
        testID="login-button"
        onPress={() => auth.login({ email: 'demo@example.com', password: 'Secret123!' })}
      />
      <Pressable testID="logout-button" onPress={() => auth.logout()} />
    </>
  );
}

function AuthProbe({ onReady }: { onReady: (auth: ReturnType<typeof useAuth>) => void }) {
  const auth = useAuth();
  useEffect(() => {
    onReady(auth);
  }, [auth, onReady]);
  return null;
}

describe('AuthProvider', () => {
  it('logs in and updates the auth context', async () => {
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    (authApi.me as jest.Mock).mockResolvedValue(profile);
    (customersApi.me as jest.Mock).mockResolvedValue({
      profile: { username: 'swift-otter-1234', name: 'Johnny', birthYear: 1985 },
      favorites: [],
    });
    const { getByTestId } = render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => expect(getByTestId('status').props.children).toBe('unauthenticated'));

    await act(async () => {
      fireEvent.press(getByTestId('login-button'));
    });

    await waitFor(() => expect(getByTestId('status').props.children).toBe('authenticated'));
    expect(getByTestId('user-email').props.children).toBe('demo@example.com');
    expect(mockSupabaseClient.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'demo@example.com',
      password: 'Secret123!',
    });
    expect(authApi.me).toHaveBeenCalledWith('access-123');
    expect(saveTokens).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: 'access-123',
        refreshToken: 'refresh-456',
      }),
    );
  });

  it('logs out and clears stored tokens', async () => {
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    (authApi.me as jest.Mock).mockResolvedValue(profile);
    mockSupabaseClient.auth.signOut.mockResolvedValue({ error: null });
    const { getByTestId } = render(
      <AuthProvider>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => expect(getByTestId('status').props.children).toBe('unauthenticated'));
    await act(async () => {
      fireEvent.press(getByTestId('login-button'));
    });
    await waitFor(() => expect(getByTestId('status').props.children).toBe('authenticated'));

    await act(async () => {
      fireEvent.press(getByTestId('logout-button'));
    });

    await waitFor(() => expect(getByTestId('status').props.children).toBe('unauthenticated'));
    expect(mockSupabaseClient.auth.signOut).toHaveBeenCalled();
    expect(clearTokens).toHaveBeenCalled();
  });

  describe('session persistence', () => {
    const storedTokens = {
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      accessTokenExpiresAt: Date.now() + 60 * 60 * 1000,
      refreshTokenExpiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      user: profile,
    };

    it('persists the user snapshot alongside the tokens', async () => {
      mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
        data: { session },
        error: null,
      });
      (authApi.me as jest.Mock).mockResolvedValue(profile);

      const { getByTestId } = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );

      await waitFor(() => expect(getByTestId('status').props.children).toBe('unauthenticated'));
      await act(async () => {
        fireEvent.press(getByTestId('login-button'));
      });
      await waitFor(() => expect(getByTestId('status').props.children).toBe('authenticated'));

      expect(saveTokens).toHaveBeenCalledWith(expect.objectContaining({ user: profile }));
    });

    it('renders the cached session on bootstrap without waiting for the profile fetch', async () => {
      (readTokens as jest.Mock).mockResolvedValue(storedTokens);
      // Never resolves — the cached snapshot must carry the UI on its own.
      (authApi.me as jest.Mock).mockReturnValue(new Promise(() => {}));

      const { getByTestId } = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );

      await waitFor(() => expect(getByTestId('status').props.children).toBe('authenticated'));
      expect(getByTestId('user-email').props.children).toBe('demo@example.com');
    });

    it('keeps the cached session when the bootstrap profile fetch fails transiently', async () => {
      (readTokens as jest.Mock).mockResolvedValue(storedTokens);
      (authApi.me as jest.Mock).mockRejectedValue(new Error('Network request failed'));

      const { getByTestId } = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );

      await waitFor(() => expect(getByTestId('status').props.children).toBe('authenticated'));
      expect(clearTokens).not.toHaveBeenCalled();
    });

    it('keeps the cached session when a 401 bootstrap triggers a refresh that fails on the network', async () => {
      (readTokens as jest.Mock).mockResolvedValue(storedTokens);
      (authApi.me as jest.Mock).mockRejectedValue(new ApiError(401, 'Unauthorized'));
      // No HTTP status on the error => transient, not a rejected credential.
      mockSupabaseClient.auth.refreshSession.mockResolvedValue({
        data: { session: null },
        error: new Error('Network request failed'),
      });

      const { getByTestId } = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );

      await waitFor(() => expect(mockSupabaseClient.auth.refreshSession).toHaveBeenCalled());
      expect(getByTestId('status').props.children).toBe('authenticated');
      expect(clearTokens).not.toHaveBeenCalled();
    });

    it('clears the session when the refresh token itself is rejected', async () => {
      (readTokens as jest.Mock).mockResolvedValue(storedTokens);
      (authApi.me as jest.Mock).mockRejectedValue(new ApiError(401, 'Unauthorized'));
      const rejected = Object.assign(new Error('Invalid Refresh Token'), { status: 400 });
      mockSupabaseClient.auth.refreshSession.mockResolvedValue({
        data: { session: null },
        error: rejected,
      });

      const { getByTestId } = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );

      await waitFor(() => expect(getByTestId('status').props.children).toBe('unauthenticated'));
      expect(clearTokens).toHaveBeenCalled();
    });
  });

  it('throws a CustomerProfileRequiredError when a customer profile is missing', async () => {
    const capture = jest.fn();
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    (authApi.me as jest.Mock).mockResolvedValue({ ...profile, customerProfile: null });
    render(
      <AuthProvider>
        <AuthProbe onReady={capture} />
      </AuthProvider>,
    );
    await waitFor(() => expect(capture).toHaveBeenCalled());
    const auth = capture.mock.calls[0][0];
    await expect(auth.login({ email: 'demo@example.com', password: 'Secret123!' })).rejects.toBeInstanceOf(
      CustomerProfileRequiredError,
    );
    expect(customersApi.createProfile).not.toHaveBeenCalled();
  });

  it('creates a customer profile when birth year is provided', async () => {
    const capture = jest.fn();
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    (authApi.me as jest.Mock)
      .mockResolvedValueOnce({ ...profile, customerProfile: null })
      .mockResolvedValueOnce({
        ...profile,
        customerProfile: { username: 'swift-otter-1234', name: 'Johnny', birthYear: 1985 },
      });
    (customersApi.me as jest.Mock).mockResolvedValue({
      profile: { username: 'swift-otter-1234', name: 'Johnny', birthYear: 1985 },
      favorites: [],
    });
    (customersApi.createProfile as jest.Mock).mockResolvedValue({
      username: 'swift-otter-1234',
      name: 'Johnny',
      birthYear: 1985,
    });
    render(
      <AuthProvider>
        <AuthProbe onReady={capture} />
      </AuthProvider>,
    );
    await waitFor(() => expect(capture).toHaveBeenCalled());
    const auth = capture.mock.calls[0][0];
    await act(async () => {
      await auth.login(
        { email: 'demo@example.com', password: 'Secret123!' },
        { name: 'Johnny', birthYear: 1985 },
      );
    });
    expect(customersApi.createProfile).toHaveBeenCalledWith('access-123', {
      name: 'Johnny',
      birthYear: 1985,
    });
    expect(authApi.me).toHaveBeenCalledTimes(2);
  });

  it('returns the onboarding vitality score when creating a customer profile', async () => {
    const capture = jest.fn();
    (readTokens as jest.Mock).mockResolvedValue({
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      accessTokenExpiresAt: Date.now() + 60_000,
      refreshTokenExpiresAt: Date.now() + 120_000,
    });
    (authApi.me as jest.Mock).mockResolvedValue({
      ...profile,
      customerProfile: null,
    });
    (customersApi.me as jest.Mock).mockRejectedValueOnce(new Error('Customer profile not found'));
    (customersApi.createProfile as jest.Mock).mockResolvedValue({
      username: 'swift-otter-1234',
      name: 'Johnny',
      birthYear: 1985,
      onboardingVitalityScore: {
        id: 'lead-1',
        email: 'demo@example.com',
        source: 'vitality-score',
        totalScore: 84,
        completedMetricCount: 10,
        scores: {
          erectionStrength: 8,
          morningErections: 8,
          libido: 9,
          sexualThoughts: 9,
          energyLevels: 8,
          moodStability: 8,
          strengthEndurance: 9,
          concentrationSharpness: 9,
          bodyComposition: 8,
          sleepQuality: 8,
        },
        band: {
          rangeLabel: '80 - 100',
          label: 'Strong vitality',
          color: '#16a34a',
        },
        createdAt: new Date().toISOString(),
        claimedAt: new Date().toISOString(),
      },
    });
    render(
      <AuthProvider>
        <AuthProbe onReady={capture} />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(capture.mock.calls.at(-1)?.[0]?.status).toBe('authenticated'),
    );

    const auth = capture.mock.calls.at(-1)?.[0];
    let result: unknown;
    await act(async () => {
      result = await auth.createCustomerProfile({ name: 'Johnny', birthYear: 1985 });
    });
    expect(result).toMatchObject({
      username: 'swift-otter-1234',
      onboardingVitalityScore: {
        totalScore: 84,
        band: { label: 'Strong vitality' },
      },
    });
  });

  it('brands native signup verification emails for vitality score', async () => {
    const capture = jest.fn();
    mockSupabaseClient.auth.signUp.mockResolvedValue({
      data: {
        user: { identities: [{}] },
        session: null,
      },
      error: null,
    });
    render(
      <AuthProvider>
        <AuthProbe onReady={capture} />
      </AuthProvider>,
    );
    await waitFor(() => expect(capture).toHaveBeenCalled());

    const auth = capture.mock.calls.at(-1)?.[0];
    let result: unknown;
    await act(async () => {
      result = await auth.register({
        email: 'new@example.com',
        password: 'Secret123!',
        termsAccepted: true,
        termsVersion: '2026-01',
      });
    });

    expect(result).toEqual({ requiresVerification: true });
    expect(mockSupabaseClient.auth.signUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'Secret123!',
      options: {
        emailRedirectTo: expect.stringContaining('brand=vitality'),
        data: expect.objectContaining({
          [LAST_AUTH_BRAND_METADATA_KEY]: VITALITY_AUTH_EMAIL_BRAND,
          role: 'customer',
          terms_accepted: true,
          terms_version: '2026-01',
        }),
      },
    });
  });

  it('brands resend verification redirects for vitality score', async () => {
    const capture = jest.fn();
    mockSupabaseClient.auth.resend.mockResolvedValue({ error: null });
    render(
      <AuthProvider>
        <AuthProbe onReady={capture} />
      </AuthProvider>,
    );
    await waitFor(() => expect(capture).toHaveBeenCalled());

    const auth = capture.mock.calls.at(-1)?.[0];
    await act(async () => {
      await auth.resendVerification('new@example.com');
    });

    expect(mockSupabaseClient.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'new@example.com',
      options: {
        emailRedirectTo: expect.stringContaining('brand=vitality'),
      },
    });
  });
});
